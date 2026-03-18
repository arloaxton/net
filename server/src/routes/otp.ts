import { Router, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth, AuthRequest } from '../middleware/auth';
import {
  getProfileByUserId,
  insertOtpRequest,
  updateOtpRequestSuccess,
  updateOtpRequestFailed,
} from '../services/supabase';
import { fetchNetflixOtp } from '../services/gmail';

export const otpRouter = Router();

// OTP-specific rate limit: 3 requests per 10 minutes per IP
const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many OTP requests. Please wait 10 minutes before trying again.',
  },
});

otpRouter.post('/request', otpLimiter, requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  let requestId: string | null = null;

  try {
    // 1. Get profile and netflix_email
    const profile = await getProfileByUserId(userId);
    if (!profile || !profile.netflix_email) {
      res.status(400).json({
        error: 'Netflix email not configured. Please update your profile first.',
      });
      return;
    }

    // 2. Insert pending log
    requestId = await insertOtpRequest(userId);

    // 3. Fetch OTP from Gmail IMAP
    const result = await fetchNetflixOtp();

    if (result) {
      // 4a. Update log as success (masked)
      await updateOtpRequestSuccess(requestId, result.masked);

      res.json({
        success: true,
        code: result.code,
        expiresHintMinutes: 15,
      });
    } else {
      // 4b. Update log as failed
      const errMsg = 'No Netflix verification code found in recent emails.';
      await updateOtpRequestFailed(requestId, errMsg);

      res.status(404).json({
        error: errMsg,
        hint: 'Make sure a Netflix sign-in request was just sent, then try again.',
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[OTP] Error (no sensitive data):', message.replace(/\d{4,8}/g, '****'));

    if (requestId) {
      await updateOtpRequestFailed(requestId, 'Server error during OTP fetch').catch(() => {});
    }

    res.status(500).json({
      error: 'Failed to retrieve verification code. Please try again.',
    });
  }
});
