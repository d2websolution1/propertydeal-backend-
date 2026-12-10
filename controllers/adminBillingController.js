// controllers/adminBillingController.js
import mongoose from 'mongoose';
import Payment from '../models/Payment.js';
import Subscription from '../models/Subscription.js';
import User from '../models/User.js';
import { resolvePlanFromDb } from '../utils/planHelper.js';

// GET /api/admin/payments
export const getAllPayments = async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = {};

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (search) {
      filter.$or = [
        { transactionId: { $regex: search, $options: 'i' } },
        { userName: { $regex: search, $options: 'i' } },
        { userEmail: { $regex: search, $options: 'i' } },
        { plan: { $regex: search, $options: 'i' } },
      ];
    }

    const payments = await Payment.find(filter).sort({ createdAt: -1 });

    // Compute real-time aggregates directly from database documents
    const allRecords = await Payment.find({});
    const totalRevenue = allRecords
      .filter((p) => p.status === 'completed')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    const completedAmount = totalRevenue;
    const pendingAmount = allRecords
      .filter((p) => p.status === 'pending')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    const refundedAmount = allRecords
      .filter((p) => p.status === 'refunded')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    const counts = {
      all: allRecords.length,
      completed: allRecords.filter((p) => p.status === 'completed').length,
      pending: allRecords.filter((p) => p.status === 'pending').length,
      failed: allRecords.filter((p) => p.status === 'failed').length,
      refunded: allRecords.filter((p) => p.status === 'refunded').length,
    };

    res.json({
      success: true,
      payments,
      summary: {
        totalRevenue,
        completedAmount,
        pendingAmount,
        refundedAmount,
        counts,
      },
    });
  } catch (error) {
    console.error('Error in getAllPayments:', error);
    res.status(500).json({ success: false, message: 'Server error loading payments' });
  }
};

// POST /api/admin/payments
export const createPayment = async (req, res) => {
  try {
    const {
      transactionId,
      userName,
      userEmail,
      userPhone,
      userType,
      plan,
      amount,
      status,
      paymentMethod,
      notes,
    } = req.body;

    if (!userName || !userEmail || !plan || amount === undefined) {
      return res.status(400).json({ message: 'Missing required payment fields' });
    }

    const txId = transactionId || `PAY-IND-${Math.floor(100000 + Math.random() * 900000)}`;

    // Try finding linked user
    let userObj = await User.findOne({ email: userEmail.toLowerCase().trim() });

    const payment = await Payment.create({
      transactionId: txId,
      user: userObj?._id || null,
      userName: userName.trim(),
      userEmail: userEmail.toLowerCase().trim(),
      userPhone: userPhone || userObj?.phone || '',
      userType: userType || userObj?.userType || 'Owner',
      plan: plan.trim(),
      amount: Number(amount),
      status: status || 'completed',
      paymentMethod: paymentMethod || 'UPI',
      notes: notes || '',
    });

    res.status(201).json({ success: true, payment });
  } catch (error) {
    console.error('Error creating payment:', error);
    res.status(500).json({ success: false, message: error.message || 'Payment creation failed' });
  }
};

// PUT /api/admin/payments/:id
export const updatePayment = async (req, res) => {
  try {
    const {
      transactionId,
      userName,
      userEmail,
      userPhone,
      userType,
      plan,
      amount,
      status,
      paymentMethod,
      notes,
    } = req.body;

    const id = req.params.id;
    let payment = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      payment = await Payment.findById(id);
    }
    if (!payment) {
      payment = await Payment.findOne({ transactionId: id });
    }

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }

    if (transactionId) payment.transactionId = transactionId.trim();
    if (userName) payment.userName = userName.trim();
    if (userEmail) payment.userEmail = userEmail.toLowerCase().trim();
    if (userPhone !== undefined) payment.userPhone = userPhone.trim();
    if (userType) payment.userType = userType;
    if (plan) payment.plan = plan.trim();
    if (amount !== undefined && amount !== null && amount !== '') payment.amount = Number(amount);
    if (status) payment.status = status;
    if (paymentMethod) payment.paymentMethod = paymentMethod;
    if (notes !== undefined) payment.notes = notes;

    await payment.save();

    // If payment is completed, auto-activate plan for user using live DB plan definition
    if (payment.status === 'completed' && payment.userEmail) {
      try {
        const u = await User.findOne({ email: payment.userEmail.toLowerCase().trim() });
        if (u) {
          const planInfo = await resolvePlanFromDb(payment.plan, payment.amount);
          const days = planInfo.days || 30;
          u.activePlan = planInfo.name;
          u.listingLimit = planInfo.limit || 2;
          u.featuredLimit = (u.featuredLimit || 0) + (planInfo.featured || 0);
          u.planExpiresAt = u.planStartedAt
            ? new Date(new Date(u.planStartedAt).getTime() + days * 24 * 60 * 60 * 1000)
            : new Date(Date.now() + days * 24 * 60 * 60 * 1000);
          await u.save();
          console.log(`✅ Activated plan "${u.activePlan}" for ${u.email} on payment completion`);
        }
      } catch (userErr) {
        console.warn('Could not auto-activate user on payment completion:', userErr.message);
      }
    }

    res.json({ success: true, payment, message: 'Payment updated successfully' });
  } catch (error) {
    console.error('Error updating payment:', error);
    res.status(500).json({ success: false, message: error.message || 'Update failed' });
  }
};

export const updatePaymentStatus = updatePayment;

// DELETE /api/admin/payments/:id
export const deletePayment = async (req, res) => {
  try {
    const id = req.params.id;
    let payment = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      payment = await Payment.findByIdAndDelete(id);
    }
    if (!payment) {
      payment = await Payment.findOneAndDelete({ transactionId: id });
    }

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }
    res.json({ success: true, message: 'Payment deleted successfully' });
  } catch (error) {
    console.error('Error deleting payment:', error);
    res.status(500).json({ success: false, message: error.message || 'Delete failed' });
  }
};

// Standard subscription packages matching client specifications (3 plans only)
export const STANDARD_SUBSCRIPTION_PLANS = [
  {
    name: 'Free Starter (30 Days)',
    tier: 'free',
    targetAudience: 'All',
    price: 0,
    billingCycle: 'one-time',
    listingLimit: 2,
    featuredLimit: 0,
    validityDays: 30,
    features: [
      '2 Free Property Listings',
      '1 Month (30 Days) Validity',
      'Active by Default for All New Users',
      'Direct Buyer Phone & Inquiries',
      'Standard Search Placement',
    ],
    badge: 'FREE',
    isActive: true,
  },
  {
    name: 'Gold Plan (90 Days)',
    tier: 'silver',
    targetAudience: 'All',
    price: 499,
    billingCycle: 'quarterly',
    listingLimit: 10,
    featuredLimit: 2,
    validityDays: 90,
    features: [
      '10 Property Listings Quota',
      '3 Months (90 Days) Validity',
      'Verified Badge on Listings',
      'Top Search Results Placement',
      'Direct WhatsApp & Call Inquiries',
    ],
    badge: 'POPULAR',
    isActive: true,
  },
  {
    name: 'Pro Plan (270 Days)',
    tier: 'gold',
    targetAudience: 'All',
    price: 999,
    billingCycle: 'half-yearly',
    listingLimit: 30,
    featuredLimit: 5,
    validityDays: 270,
    features: [
      '30 Property Listings Quota',
      '9 Months (270 Days) Extended Validity',
      'Gold Verified Badge',
      '5 Featured Boost Slots',
      'Priority Buyer Leads & Direct Inquiries',
    ],
    badge: 'BEST VALUE',
    isActive: true,
  },
];

// GET /api/admin/subscriptions/plans (Only seeds defaults when collection is empty; preserves all Admin edits/deletes)
export const getAllSubscriptions = async (req, res) => {
  try {
    const count = await Subscription.countDocuments();
    if (count === 0) {
      await Subscription.insertMany(STANDARD_SUBSCRIPTION_PLANS);
    }

    const plans = await Subscription.find({}).sort({ price: 1, createdAt: 1 });
    res.json(plans);
  } catch (error) {
    console.error('Error loading subscriptions:', error);
    res.status(500).json({ message: 'Server error loading subscriptions' });
  }
};

// POST /api/admin/subscriptions/plans
export const createSubscription = async (req, res) => {
  try {
    const plan = await Subscription.create({
      name: String(req.body.name || '').trim(),
      tier: req.body.tier || 'silver',
      targetAudience: req.body.targetAudience || 'All',
      price: Number(req.body.price) || 0,
      billingCycle: req.body.billingCycle || 'monthly',
      listingLimit: Number(req.body.listingLimit) >= 0 ? Number(req.body.listingLimit) : 5,
      featuredLimit: Number(req.body.featuredLimit) >= 0 ? Number(req.body.featuredLimit) : 0,
      validityDays: Number(req.body.validityDays) > 0 ? Number(req.body.validityDays) : 30,
      features: Array.isArray(req.body.features) ? req.body.features : [],
      badge: String(req.body.badge || '').trim(),
      isActive: req.body.isActive !== false,
    });
    res.status(201).json({ success: true, plan });
  } catch (error) {
    console.error('Error creating subscription:', error);
    res.status(500).json({ message: error.message || 'Failed to create subscription' });
  }
};

// PUT /api/admin/subscriptions/plans/:id
export const updateSubscription = async (req, res) => {
  try {
    const updates = {};
    const fields = ['name', 'tier', 'targetAudience', 'billingCycle', 'features', 'badge', 'isActive'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });
    if (req.body.price !== undefined) updates.price = Number(req.body.price) || 0;
    if (req.body.listingLimit !== undefined) updates.listingLimit = Number(req.body.listingLimit) || 0;
    if (req.body.featuredLimit !== undefined) updates.featuredLimit = Number(req.body.featuredLimit) || 0;
    if (req.body.validityDays !== undefined) updates.validityDays = Number(req.body.validityDays) || 30;

    const plan = await Subscription.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!plan) return res.status(404).json({ message: 'Subscription not found' });
    res.json({ success: true, plan });
  } catch (error) {
    console.error('Error updating subscription:', error);
    res.status(500).json({ message: error.message || 'Failed to update subscription' });
  }
};

// DELETE /api/admin/subscriptions/plans/:id
export const deleteSubscription = async (req, res) => {
  try {
    const deleted = await Subscription.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Subscription plan not found' });
    }
    res.json({ success: true, message: 'Subscription plan deleted successfully' });
  } catch (error) {
    console.error('Error deleting subscription:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to delete subscription' });
  }
};
