// utils/planHelper.js
import Subscription from '../models/Subscription.js';

export const PLAN_PRESETS = [
  {
    id: "free-starter",
    name: "Free Starter (30 Days)",
    price: 0,
    priceLabel: "₹0",
    limit: 2,
    days: 30,
    featured: 0,
    desc: "2 free listings for 1 month (Active by default)",
  },
  {
    id: "gold-499",
    name: "Gold Plan (90 Days)",
    price: 499,
    priceLabel: "₹499",
    limit: 10,
    days: 90,
    featured: 2,
    desc: "₹499 me 10 listings for 3 months",
  },
  {
    id: "pro-999",
    name: "Pro Plan (270 Days)",
    price: 999,
    priceLabel: "₹999",
    limit: 30,
    days: 270,
    featured: 5,
    desc: "₹999 me 30 listings for 9 months",
  },
];

function matchDbPlan(planName, explicitPrice, dbPlans = []) {
  if (!Array.isArray(dbPlans) || dbPlans.length === 0) return null;
  const lower = String(planName || '').trim().toLowerCase();
  if (lower) {
    const byName = dbPlans.find((p) => String(p.name || '').trim().toLowerCase() === lower);
    if (byName) return byName;
  }
  if (explicitPrice !== undefined && explicitPrice !== null && String(explicitPrice).trim() !== '') {
    const pNum = Number(String(explicitPrice).replace(/[^\d.]/g, ''));
    if (!Number.isNaN(pNum)) {
      const byPrice = dbPlans.find((p) => Number(p.price) === pNum);
      if (byPrice) return byPrice;
    }
  }
  return null;
}

/**
 * Accurately resolve plan details (name, price label, price number, validity days, listing limit, featured)
 * checking live MongoDB Subscription plans first, with fallback to presets or custom plan fields.
 */
export function resolvePlanDetails(planName, explicitPrice, explicitDays, dbPlans = []) {
  const name = String(planName || '').trim();
  const lower = name.toLowerCase();

  // 0. Live DB plan match first (supports Admin-added / edited custom plans in real time)
  const dbMatch = matchDbPlan(name, explicitPrice, dbPlans);
  if (dbMatch) {
    const priceNum = Number(dbMatch.price) || 0;
    return {
      name: dbMatch.name,
      price: `₹${priceNum}`,
      priceNum,
      days: Number(dbMatch.validityDays) || Number(explicitDays) || 30,
      limit: Number(dbMatch.listingLimit) || 2,
      featured: Number(dbMatch.featuredLimit) || 0,
      isFree: priceNum === 0,
    };
  }

  // 1. Free starter plan
  if (!name || lower.includes('free') || lower.includes('starter') || lower.includes('फ्री')) {
    return {
      name: name || 'Free Starter (30 Days)',
      price: '₹0',
      priceNum: 0,
      days: Number(explicitDays) || 30,
      limit: 2,
      featured: 0,
      isFree: true,
    };
  }

  // 2. Standard Pro Plan fallback
  if (lower.includes('pro plan') || lower === 'pro' || (lower.includes('999') && !name.includes('₹99 '))) {
    return {
      name: 'Pro Plan (270 Days)',
      price: '₹999',
      priceNum: 999,
      days: Number(explicitDays) || 270,
      limit: 30,
      featured: 5,
      isFree: false,
    };
  }

  // 3. Standard Gold Plan fallback
  if (lower.includes('gold') || lower.includes('499')) {
    return {
      name: 'Gold Plan (90 Days)',
      price: '₹499',
      priceNum: 499,
      days: Number(explicitDays) || 90,
      limit: 10,
      featured: 2,
      isFree: false,
    };
  }

  // 4. Preserve custom plan name / explicit price instead of overwriting with Free Starter
  const parsedPrice = explicitPrice !== undefined && explicitPrice !== null
    ? Number(String(explicitPrice).replace(/[^\d.]/g, ''))
    : NaN;
  const pNum = !Number.isNaN(parsedPrice) ? parsedPrice : 0;
  const dNum = Number(explicitDays) > 0 ? Number(explicitDays) : 30;
  return {
    name,
    price: `₹${pNum}`,
    priceNum: pNum,
    days: dNum,
    limit: pNum >= 999 ? 30 : pNum >= 499 ? 10 : pNum > 0 ? 1 : 2,
    featured: 0,
    isFree: pNum === 0,
  };
}

export async function resolvePlanFromDb(planName, explicitPrice, explicitDays) {
  let dbPlans = [];
  try {
    dbPlans = await Subscription.find({});
  } catch (e) {}
  return resolvePlanDetails(planName, explicitPrice, explicitDays, dbPlans);
}
