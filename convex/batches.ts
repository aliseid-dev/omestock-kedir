import { query, mutation, MutationCtx } from "./_generated/server";
import { v } from "convex/values";

interface CreateBatchInput {
  clientId: any;
  productId: string;
  productName: string;
  productCode?: string;
  restockId?: string;
  locationType?: string;
  locationId?: string;
  locationName?: string;
  quantity: number;
  costPerUnit?: number;
  supplierName?: string;
  recordedBy?: string;
  date: string;
  createdAt: string;
}

/**
 * Create a FIFO stock batch when inventory is restocked.
 * If costPerUnit is missing or <= 0, marks the batch as "pending_cost"
 * so the owner can enter the purchase price later on the Batch Pricing page.
 */
export async function createBatchFromRestock(ctx: MutationCtx, input: CreateBatchInput) {
  if (!input.quantity || input.quantity <= 0) return null;

  const hasValidCost = typeof input.costPerUnit === "number" && input.costPerUnit > 0;

  const batchId = await ctx.db.insert("stockBatches", {
    clientId: input.clientId,
    productId: input.productId,
    productName: input.productName,
    productCode: input.productCode,
    restockId: input.restockId,
    locationType: input.locationType,
    locationId: input.locationId,
    locationName: input.locationName,
    initialQty: input.quantity,
    remainingQty: input.quantity,
    costPerUnit: hasValidCost ? input.costPerUnit : undefined,
    costStatus: hasValidCost ? "priced" : "pending_cost",
    supplierName: input.supplierName,
    recordedBy: input.recordedBy,
    date: input.date,
    createdAt: input.createdAt,
  });

  if (hasValidCost) {
    try {
      const product = await ctx.db.get(input.productId as any);
      if (product) {
        await ctx.db.patch(product._id, { costPrice: input.costPerUnit });
      }
    } catch {
      // Ignore if productId is not a valid Convex document ID
    }
  }

  return batchId;
}

/**
 * Consume oldest-first (FIFO) stock batches for a sold item.
 * Returns exact allocated batch costs and marks "incomplete" if any consumed
 * batch is still waiting for a purchase price.
 */
export async function deductFifoBatches(
  ctx: MutationCtx,
  params: { clientId: any; productId: string; quantity: number }
) {
  const { clientId, productId, quantity } = params;
  if (!quantity || quantity <= 0) {
    return {
      costPrice: undefined as number | undefined,
      totalCost: 0,
      costStatus: "priced" as const,
      costAllocations: [] as Array<{ batchId: string; quantity: number; costPerUnit?: number }>,
    };
  }

  const productBatches = await ctx.db
    .query("stockBatches")
    .withIndex("by_clientId_productId", (q) =>
      q.eq("clientId", clientId).eq("productId", productId)
    )
    .collect();

  const availableBatches = productBatches
    .filter((b) => b.remainingQty > 0)
    .sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));

  let remainingToDeduct = quantity;
  let totalCost = 0;
  let hasMissingCost = false;
  const costAllocations: Array<{ batchId: string; quantity: number; costPerUnit?: number }> = [];

  for (const batch of availableBatches) {
    if (remainingToDeduct <= 0) break;
    const take = Math.min(remainingToDeduct, batch.remainingQty);
    await ctx.db.patch(batch._id, {
      remainingQty: batch.remainingQty - take,
    });

    const isPriced = batch.costStatus === "priced" && typeof batch.costPerUnit === "number" && batch.costPerUnit > 0;
    if (isPriced) {
      totalCost += take * (batch.costPerUnit as number);
    } else {
      hasMissingCost = true;
    }

    costAllocations.push({
      batchId: batch._id,
      quantity: take,
      costPerUnit: isPriced ? batch.costPerUnit : undefined,
    });

    remainingToDeduct -= take;
  }

  // Fallback for pre-batch stock or oversold items
  if (remainingToDeduct > 0) {
    let fallbackCost = 0;
    try {
      const product = await ctx.db.get(productId as any);
      if (product && typeof (product as any).costPrice === "number" && (product as any).costPrice > 0) {
        fallbackCost = (product as any).costPrice;
      }
    } catch {
      // Ignore invalid ID
    }

    if (fallbackCost > 0) {
      totalCost += remainingToDeduct * fallbackCost;
    } else {
      hasMissingCost = true;
    }
  }

  const costStatus = hasMissingCost ? ("incomplete" as const) : ("priced" as const);
  const effectiveUnitCost = !hasMissingCost && quantity > 0 ? totalCost / quantity : undefined;

  return {
    costPrice: effectiveUnitCost,
    totalCost,
    costStatus,
    costAllocations,
  };
}

// Retrieve all stock batches for an organization
export const getBatches = query({
  args: { clientId: v.id("clients") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("stockBatches")
      .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId))
      .order("desc")
      .collect();
  },
});

// Seed FIFO batches from historical restocks + approvalRequests (preserving exact restock date & requester)
export const seedInitialBatches = mutation({
  args: {
    clientId: v.id("clients"),
    recordedBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const products = await ctx.db
      .query("products")
      .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId))
      .collect();
    const warehouses = await ctx.db
      .query("warehouses")
      .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId))
      .collect();
    const stores = await ctx.db
      .query("stores")
      .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId))
      .collect();
    const existingBatches = await ctx.db
      .query("stockBatches")
      .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId))
      .collect();
    const allRestocks = await ctx.db
      .query("restocks")
      .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId))
      .collect();
    const allApprovals = await ctx.db
      .query("approvalRequests")
      .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId))
      .collect();

    const approvedPurchases = allApprovals.filter(
      (a) => a.type === "direct_purchase" && a.status === "approved"
    );

    const now = new Date().toISOString();
    const today = now.split("T")[0];
    let createdCount = 0;

    for (const product of products) {
      const pId = product._id;
      const prodBatches = existingBatches.filter((b) => b.productId === pId);
      const nonOpeningBatches = prodBatches.filter((b) => b.locationType !== "opening");
      const openingBatches = prodBatches.filter((b) => b.locationType === "opening");

      // Skip if this product already has real batches and no generic "opening" placeholder to replace
      if (nonOpeningBatches.length > 0 && openingBatches.length === 0) continue;

      // Remove previous generic "opening" placeholder batches so we can rebuild with exact restock dates & requesters
      for (const oldOpening of openingBatches) {
        await ctx.db.delete(oldOpening._id);
      }

      let totalQty = 0;
      for (const wh of warehouses) {
        totalQty += Number((wh.stock as any)?.[pId] || 0);
      }
      for (const st of stores) {
        totalQty += Number((st.stock as any)?.[pId] || 0);
      }

      // Subtract stock already accounted for by real non-opening batches
      const alreadyBatchedQty = nonOpeningBatches.reduce((sum, b) => sum + (b.remainingQty || 0), 0);
      totalQty = Math.max(0, totalQty - alreadyBatchedQty);

      if (totalQty <= 0) continue;

      // Collect historical restock entries from BOTH `restocks` and legacy `approvalRequests`
      const historicalEntries: Array<{
        restockId?: string;
        locationType: string;
        locationId?: string;
        locationName: string;
        quantity: number;
        costPerUnit?: number;
        supplierName?: string;
        recordedBy: string;
        date: string;
        createdAt: string;
      }> = [];
      const matchedApprovalIds = new Set<string>();

      for (const r of allRestocks) {
        const matchedItem = (r.items || []).find(
          (it) =>
            it.productId === pId ||
            (it.productName && it.productName.trim().toLowerCase() === product.name.trim().toLowerCase())
        );
        if (!matchedItem || matchedItem.quantity <= 0) continue;

        const rTime = r.createdAt ? new Date(r.createdAt).getTime() : (r._creationTime || 0);
        const matchedApproval = approvedPurchases.find((a) => {
          if (a.destinationLocationId !== r.destinationId) return false;
          const aTime = a.reviewedAt ? new Date(a.reviewedAt).getTime() : (a._creationTime || 0);
          if (rTime && aTime && Math.abs(rTime - aTime) < 15000) return true;
          return a.items?.some(
            (ai) =>
              ai.productId === pId ||
              (ai.productName && ai.productName.trim().toLowerCase() === matchedItem.productName.trim().toLowerCase())
          );
        });
        if (matchedApproval) matchedApprovalIds.add(matchedApproval._id);

        const restockedBy =
          matchedApproval?.requestedByUserName || r.recordedBy || args.recordedBy || "Staff";
        const restockCreatedAt =
          matchedApproval?.createdAt ||
          (matchedApproval?._creationTime ? new Date(matchedApproval._creationTime).toISOString() : undefined) ||
          r.createdAt ||
          (r._creationTime ? new Date(r._creationTime).toISOString() : now);
        const restockDate =
          (matchedApproval?.createdAt ? matchedApproval.createdAt.split("T")[0] : undefined) ||
          r.date ||
          restockCreatedAt.split("T")[0] ||
          today;

        historicalEntries.push({
          restockId: r._id,
          locationType: r.destinationType || "store",
          locationId: r.destinationId,
          locationName: r.destinationName || "Store",
          quantity: matchedItem.quantity,
          costPerUnit: matchedItem.costPerUnit && matchedItem.costPerUnit > 0 ? matchedItem.costPerUnit : undefined,
          supplierName: r.supplierName,
          recordedBy: restockedBy,
          date: restockDate,
          createdAt: restockCreatedAt,
        });
      }

      // Include legacy approved direct_purchase requests that don't have a `restocks` row
      for (const a of approvedPurchases) {
        if (matchedApprovalIds.has(a._id)) continue;
        const matchedItem = (a.items || []).find(
          (it) =>
            it.productId === pId ||
            (it.productName && it.productName.trim().toLowerCase() === product.name.trim().toLowerCase())
        );
        if (!matchedItem || matchedItem.quantity <= 0) continue;

        const restockCreatedAt =
          a.createdAt ||
          (a._creationTime ? new Date(a._creationTime).toISOString() : undefined) ||
          a.reviewedAt ||
          now;
        const restockDate = restockCreatedAt.split("T")[0] || today;

        historicalEntries.push({
          locationType: a.destinationLocationType || "store",
          locationId: a.destinationLocationId,
          locationName: a.destinationLocationName || "Store",
          quantity: matchedItem.quantity,
          costPerUnit: matchedItem.costPerUnit && matchedItem.costPerUnit > 0 ? matchedItem.costPerUnit : undefined,
          supplierName: a.supplierName,
          recordedBy: a.requestedByUserName || a.reviewedByUserName || args.recordedBy || "Staff",
          date: restockDate,
          createdAt: restockCreatedAt,
        });
      }

      // Sort newest first so we assign current on-hand stock to the most recent restocks (FIFO)
      historicalEntries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      let unallocatedStock = totalQty;
      const batchesToInsert: typeof historicalEntries & Array<{ initialQty: number; remainingQty: number }> = [] as any;

      for (const entry of historicalEntries) {
        if (unallocatedStock <= 0) break;
        const remainingFromThisBatch = Math.min(unallocatedStock, entry.quantity);
        batchesToInsert.push({
          ...entry,
          initialQty: entry.quantity,
          remainingQty: remainingFromThisBatch,
        } as any);
        unallocatedStock -= remainingFromThisBatch;
      }

      // Any remaining stock older than recorded restocks goes into Opening Stock dated product.createdAt / _creationTime
      if (unallocatedStock > 0) {
        const openingCreatedAt =
          product.createdAt ||
          (product._creationTime ? new Date(product._creationTime).toISOString() : now);
        const openingDate = openingCreatedAt.split("T")[0] || today;
        const hasProdCost = typeof product.costPrice === "number" && product.costPrice > 0;
        batchesToInsert.push({
          locationType: "opening",
          locationName: "Opening Stock",
          quantity: unallocatedStock,
          initialQty: unallocatedStock,
          remainingQty: unallocatedStock,
          costPerUnit: hasProdCost ? product.costPrice : undefined,
          recordedBy: args.recordedBy || "Opening Stock",
          date: openingDate,
          createdAt: openingCreatedAt,
        } as any);
      }

      for (const b of batchesToInsert as any[]) {
        const hasCost = typeof b.costPerUnit === "number" && b.costPerUnit > 0;
        await ctx.db.insert("stockBatches", {
          clientId: args.clientId,
          productId: pId,
          productName: product.name,
          productCode: product.code,
          restockId: b.restockId,
          locationType: b.locationType,
          locationId: b.locationId,
          locationName: b.locationName,
          initialQty: b.initialQty,
          remainingQty: b.remainingQty,
          costPerUnit: hasCost ? b.costPerUnit : undefined,
          costStatus: hasCost ? "priced" : "pending_cost",
          supplierName: b.supplierName,
          recordedBy: b.recordedBy,
          date: b.date,
          createdAt: b.createdAt,
        });
        createdCount += 1;
      }
    }

    return { createdCount };
  },
});

// Batch-update (or edit) purchase prices and retroactively backfill affected sales
export const updateBatchPrices = mutation({
  args: {
    clientId: v.id("clients"),
    updates: v.array(
      v.object({
        batchId: v.id("stockBatches"),
        costPerUnit: v.number(),
      })
    ),
    updatedBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const validUpdates = args.updates.filter((u) => u.costPerUnit > 0);
    if (validUpdates.length === 0) return { updatedBatches: 0, backfilledSales: 0 };

    const priceByBatchId = new Map<string, number>();
    const restockIdsToSync = new Set<string>();
    let updatedBatches = 0;

    for (const upd of validUpdates) {
      const batch = await ctx.db.get(upd.batchId);
      if (!batch || batch.clientId !== args.clientId) continue;

      await ctx.db.patch(upd.batchId, {
        costPerUnit: upd.costPerUnit,
        costStatus: "priced",
      });
      priceByBatchId.set(upd.batchId, upd.costPerUnit);
      updatedBatches += 1;

      if (batch.restockId) {
        restockIdsToSync.add(batch.restockId);
      }

      try {
        const product = await ctx.db.get(batch.productId as any);
        if (product) {
          await ctx.db.patch(product._id, { costPrice: upd.costPerUnit });
        }
      } catch {
        // Ignore invalid product ID
      }
    }

    // Sync linked restock records
    for (const restockId of restockIdsToSync) {
      try {
        const restock = await ctx.db.get(restockId as any);
        if (!restock || !Array.isArray((restock as any).items)) continue;

        const batchesForRestock = await ctx.db
          .query("stockBatches")
          .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId))
          .collect();
        const matchingBatches = batchesForRestock.filter((b) => b.restockId === restockId);

        const nextItems = (restock as any).items.map((it: any) => {
          const matchedBatch = matchingBatches.find((b) => b.productId === it.productId);
          if (matchedBatch && typeof matchedBatch.costPerUnit === "number" && matchedBatch.costPerUnit > 0) {
            return { ...it, costPerUnit: matchedBatch.costPerUnit };
          }
          return it;
        });

        const nextTotalCost = nextItems.reduce(
          (sum: number, it: any) => sum + (Number(it.quantity) || 0) * (Number(it.costPerUnit) || 0),
          0
        );

        await ctx.db.patch(restock._id, {
          items: nextItems,
          totalCost: nextTotalCost > 0 ? nextTotalCost : undefined,
        });
      } catch {
        // Ignore if restockId doesn't resolve
      }
    }

    // Retroactively backfill any sales that consumed these batches
    let backfilledSales = 0;
    const allSales = await ctx.db
      .query("sales")
      .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId))
      .collect();

    for (const sale of allSales) {
      if (!Array.isArray(sale.items)) continue;
      let saleModified = false;

      const updatedItems = sale.items.map((item) => {
        if (!Array.isArray(item.costAllocations) || item.costAllocations.length === 0) {
          return item;
        }

        let itemModified = false;
        const nextAllocations = item.costAllocations.map((alloc) => {
          const newPrice = priceByBatchId.get(alloc.batchId);
          if (newPrice !== undefined) {
            itemModified = true;
            return { ...alloc, costPerUnit: newPrice };
          }
          return alloc;
        });

        if (!itemModified) return item;
        saleModified = true;

        const allPriced = nextAllocations.every(
          (a) => typeof a.costPerUnit === "number" && a.costPerUnit > 0
        );
        const allocatedQty = nextAllocations.reduce((sum, a) => sum + a.quantity, 0);
        const nextTotalCost = nextAllocations.reduce(
          (sum, a) => sum + a.quantity * (Number(a.costPerUnit) || 0),
          0
        );

        const fullyCovered = allPriced && allocatedQty >= item.quantity;
        return {
          ...item,
          costAllocations: nextAllocations,
          totalCost: nextTotalCost,
          costStatus: fullyCovered ? ("priced" as const) : ("incomplete" as const),
          costPrice: fullyCovered && item.quantity > 0 ? nextTotalCost / item.quantity : item.costPrice,
        };
      });

      if (saleModified) {
        await ctx.db.patch(sale._id, { items: updatedItems });
        backfilledSales += 1;
      }
    }

    const now = new Date().toISOString();
    try {
      await ctx.db.insert("auditLogs", {
        clientId: args.clientId,
        actorId: "owner",
        actorName: args.updatedBy || "Store Owner",
        role: "owner",
        action: "BATCH_PRICES_UPDATED",
        description: `Updated purchase prices for ${updatedBatches} restock batch(es) and backfilled ${backfilledSales} sale(s).`,
        timestamp: now,
      });
    } catch {
      // Non-critical
    }

    return { updatedBatches, backfilledSales };
  },
});
