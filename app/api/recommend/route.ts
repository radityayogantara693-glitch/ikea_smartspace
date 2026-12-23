import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { enhanceRecommendationsWithAi, isAiConfigured } from "@/lib/ai";
import { getSession } from "@/lib/auth";
import { runFitCheck } from "@/lib/fit-check";
import { normalizeProductTypes } from "@/lib/product-types";
import { getRoomPolicy, isRecommendationEligible } from "@/lib/room-categories";
import { buildLocalRecommendations, sanitizeRecommendationItems, sortRecommendations } from "@/lib/scoring";
import { getStore } from "@/lib/store";
import type { RecommendationItem } from "@/lib/types";
import { validateRecommendPayload } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface EngineOutcome {
  recommendations: RecommendationItem[];
  summary: string;
  engine: "llm" | "deterministic";
  model: string;
  raw_response: Record<string, unknown>;
  ai_error?: string;
}

export async function POST(request: Request) {
  const started = Date.now();
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid. Gunakan JSON." }, { status: 400 });
  }

  const parsed = validateRecommendPayload(body);
  if (!parsed.ok || !parsed.value) {
    return NextResponse.json(
      { error: "Data ruangan atau preferensi belum lengkap.", errors: parsed.errors },
      { status: 422 },
    );
  }

  try {
    const { room } = parsed.value;
    const session = await getSession();
    const providedName = typeof body.customer_name === "string" ? body.customer_name.trim() : "";
    const customer_name = providedName.length >= 2 ? parsed.value.customer_name : session?.name || parsed.value.customer_name;
    const store = await getStore();
    const [products, rules] = await Promise.all([store.listProducts(), store.listRules()]);
    if (products.length === 0) {
      return NextResponse.json(
        { error: "Katalog furnitur masih kosong. Tambahkan produk melalui dashboard Catalog Admin." },
        { status: 409 },
      );
    }

    const baseFit = runFitCheck(room);
    const fitCheck = {
      ...baseFit,
      extracted_notes: room.extracted_notes || "Dihitung dari ukuran manual pelanggan.",
      confidence: room.confidence ?? "high",
    };

    const policy = getRoomPolicy(room.room_type);
    const local = buildLocalRecommendations(products, rules, room, fitCheck);
    const localEligible = local.recommendations.filter(isRecommendationEligible);
    const outcome: EngineOutcome = {
      recommendations: local.recommendations,
      summary: local.summary,
      engine: "deterministic",
      model: "roomfit-scoring-v1",
      raw_response: {
        room_rule_version: policy?.version,
        room_type: policy?.roomType ?? room.room_type,
        allowed_categories: policy ? [...policy.allowedCategories] : [],
        allowed_roles: policy ? [...policy.allowedRoles] : [],
        requested_product_types: normalizeProductTypes(room.product_types ?? []),
        room_matched_count: local.room_matched_count,
        eligible_count: local.eligible_count,
        fit_count: local.fit_count,
        total_evaluated: local.total_evaluated,
        fit_pass_rate: local.fit_pass_rate,
        top_5: local.recommendations.slice(0, 5).map((r) => ({
          sku: r.sku,
          category: r.category,
          fit_status: r.fit_status,
          within_budget: r.within_budget,
          eligible: r.eligible,
          product_type_priority: r.product_type_priority ?? 0,
          ai_score: r.ai_score,
        })),
      },
    };

    // Stage 3: only eligible Stage-1 + Stage-2 candidates are ever sent to AI.
    if (isAiConfigured() && localEligible.length > 0) {
      try {
        const enhanced = await enhanceRecommendationsWithAi({
          room,
          fitCheck,
          recommendations: local.recommendations,
        });
        if (enhanced) {
          const guarded = sanitizeRecommendationItems(enhanced.recommendations, products, rules, room, fitCheck);
          outcome.recommendations = guarded.items;
          outcome.summary = guarded.removed > 0 ? guarded.summary : enhanced.summary;
          outcome.engine = "llm";
          outcome.model = enhanced.model;
          outcome.raw_response = { ...enhanced.raw_response, policy_dropped_after_ai: guarded.removed };
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "AI provider tidak dapat dihubungi.";
        outcome.ai_error = message.slice(0, 240);
        console.error("[api/recommend] AI fallback ke scoring lokal:", outcome.ai_error);
      }
    }
    // If an AI call failed (or there were no eligible candidates), keep the
    // untouched strict local list and summary.
    if (outcome.ai_error || localEligible.length === 0) {
      outcome.recommendations = local.recommendations;
      outcome.summary = local.summary;
      outcome.engine = "deterministic";
      outcome.model = "roomfit-scoring-v1";
    }

    // Final defense-in-depth: never return a SKU outside the room allowlist,
    // even if a future AI/provider integration returns unexpected items.
    const sanitized = sanitizeRecommendationItems(outcome.recommendations, products, rules, room, fitCheck);
    const finalRecommendations = sortRecommendations(sanitized.items);
    const fitCount = finalRecommendations.filter(isRecommendationEligible).length;
    const totalEvaluated = finalRecommendations.length;
    const fitPassRate = totalEvaluated > 0 ? Math.round((fitCount / totalEvaluated) * 1000) / 10 : 0;

    const projectId = crypto.randomUUID();
    const recommendationId = crypto.randomUUID();
    const now = new Date().toISOString();

    await store.createProject({
      id: projectId,
      name: room.name,
      customer_name,
      room,
      fit_check: fitCheck,
      recommendation_id: null,
      reservation_id: null,
    });

    await store.createRecommendation({
      id: recommendationId,
      project_id: projectId,
      room,
      fit_check: fitCheck,
      recommendations: finalRecommendations,
      summary: outcome.summary,
      fit_pass_rate: fitPassRate,
      fit_count: fitCount,
      total_evaluated: totalEvaluated,
      engine: outcome.engine,
      model: outcome.model,
    });

    await store.updateProject(projectId, { recommendation_id: recommendationId, updated_at: now });

    // Denormalized audit log (Supabase `recommendation_logs`); local store skips.
    try {
      await store.createRecommendationLog?.({
        project_id: projectId,
        room_type: policy?.roomType ?? room.room_type,
        product_types: normalizeProductTypes(room.product_types ?? []),
        length_cm: room.length_cm,
        width_cm: room.width_cm,
        height_cm: room.height_cm,
        clearance_cm: room.clearance_cm,
        style: room.style,
        budget_idr: room.budget_idr,
        recommendations: finalRecommendations.map((item) => ({
          sku: item.sku,
          product_id: item.product_id,
          name: item.name,
          category: item.category,
          fit_status: item.fit_status,
          fit_percent: item.ai_score,
          ai_score: item.ai_score,
          reason: item.reason,
          eligible: isRecommendationEligible(item),
          within_budget: item.within_budget,
          product_type_priority: item.product_type_priority ?? 0,
        })),
        recommendation_skus: finalRecommendations.map((item) => item.sku),
        fit_count: fitCount,
        total_evaluated: totalEvaluated,
        fit_pass_rate: fitPassRate,
        summary: outcome.summary,
        engine: outcome.engine,
        model: outcome.model,
        visualization_status: "pending",
        visualization_before_url: null,
        visualization_after_url: null,
        room_photo_url: room.layout_image_url ?? null,
        ai_visualization_url: null,
        ai_visualization_status: room.layout_image_url ? "pending" : null,
      });
    } catch (logError) {
      console.error("[api/recommend] Gagal menyimpan recommendation_logs:", logError);
    }

    try {
      await store.createAiLog({
        id: crypto.randomUUID(),
        project_id: projectId,
        recommendation_id: recommendationId,
        engine: outcome.engine,
        model: outcome.model,
        latency_ms: Date.now() - started,
        output_summary: outcome.summary,
        raw_response: {
          ...outcome.raw_response,
          policy_dropped_final: sanitized.removed,
          ...(outcome.ai_error ? { ai_error: outcome.ai_error, fallback: "deterministic-scoring" } : {}),
        },
      });
    } catch (logError) {
      console.error("[api/recommend] Gagal menyimpan log AI:", logError);
    }

    return NextResponse.json(
      {
        recommendations: finalRecommendations,
        summary: outcome.summary,
        project_id: projectId,
        recommendation_id: recommendationId,
        engine: outcome.engine,
        model: outcome.model,
        fit_check: fitCheck,
        fit_count: fitCount,
        total_evaluated: totalEvaluated,
        fit_pass_rate: fitPassRate,
        eligible_count: fitCount,
        room_matched_count: totalEvaluated,
        room_policy: policy
          ? {
              version: policy.version,
              room_type: policy.roomType,
              allowed_categories: [...policy.allowedCategories],
              allowed_roles: [...policy.allowedRoles],
            }
          : null,
        room,
        customer_name,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("[api/recommend]", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyusun rekomendasi. Coba lagi beberapa saat lagi." },
      { status: 500 },
    );
  }
}
