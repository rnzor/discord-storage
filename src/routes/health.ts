import { Router, Request, Response } from 'express';

const router = Router();

router.get('/', (req: Request, res: Response) => {
  // Fix: Cast res to any to access status and json methods
  (res as any).status(200).json({
    success: true,
    data: {
      status: 'healthy',
      uptime: (process as any).uptime(),
      timestamp: new Date().toISOString(),
    },
  });
});

export default router;