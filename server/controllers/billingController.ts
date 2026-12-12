import { Request, Response } from 'express';
import { getPlans, getBillingHistory, subscribeToPlan } from '../services/billingService.js';
import { AuthRequest } from '../middleware/authMiddleware.js';
import { subscribeSchema } from '../validators/billingValidator.js';

export const getAvailablePlans = async (req: Request, res: Response) => {
  try {
    const plans = await getPlans();
    res.status(200).json(plans);
  } catch (error) {
    res.status(500).json({ error: 'Server error fetching plans' });
  }
};

export const getUserBillingHistory = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: 'Not authorized' });
    }
    const history = await getBillingHistory(user._id.toString());
    res.status(200).json(history);
  } catch (error) {
    res.status(500).json({ error: 'Server error fetching billing history' });
  }
};

export const subscribe = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: 'Not authorized' });
    }
    
    const validated = subscribeSchema.parse(req.body);
    const result = await subscribeToPlan(user._id.toString(), user.email, validated.planId);
    res.status(201).json(result);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ error: 'planId is required' });
    }
    console.error('[Billing Subscribe Error]', error instanceof Error ? error.message : error);
    const isKnownBusinessError =
      typeof error?.message === 'string' && /plan not found/i.test(error.message);
    res.status(isKnownBusinessError ? 400 : 500).json({
      error: isKnownBusinessError
        ? 'Plan not found'
        : 'Unable to process subscription right now. Please try again shortly.',
    });
  }
};
