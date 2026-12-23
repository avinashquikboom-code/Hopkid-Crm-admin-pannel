import { posApi } from '@/features/pos/api';

export interface IncomingOnlineOrder {
  id: number;
  orderNo: string;
  amount: number;
  storeName: string;
  branchId: number | null;
  customerName: string;
  receivedAt: string;
}

type OrderCallback = (orders: IncomingOnlineOrder[]) => void;

const POLL_INTERVAL_MS = 10000;

/**
 * Polls the assigned branch's online orders, seeds existing orders on first load
 * (never ringing for historical orders), deduplicates strictly by order ID, and
 * emits only newly assigned orders for the logged-in POS branch.
 */
class OrderNotificationService {
  private timer: ReturnType<typeof setInterval> | null = null;
  private activeBranchId: number | null = null;
  private branchLabel = 'POS Store';
  private initializedForBranch: number | null = null;
  private seenOrderIds = new Set<string>();
  private inFlight = false;
  private listeners = new Set<OrderCallback>();

  public subscribe(listener: OrderCallback): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public start(branchId: number | null, branchName?: string): void {
    const normalized = branchId && Number(branchId) > 0 ? Number(branchId) : null;
    if (this.activeBranchId !== normalized) {
      this.stop();
      this.activeBranchId = normalized;
      this.initializedForBranch = null;
      this.seenOrderIds.clear();
    }
    if (branchName) this.branchLabel = branchName;
    if (!normalized) return;

    // Immediate seed poll on mount/branch switch
    void this.poll();

    if (!this.timer) {
      this.timer = setInterval(() => {
        void this.poll();
      }, POLL_INTERVAL_MS);
    }
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async poll(): Promise<void> {
    if (this.inFlight || !this.activeBranchId) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const currentBranch = this.activeBranchId;
    this.inFlight = true;
    try {
      const res = await posApi.listCombinedOrders({
        channel: 'ONLINE',
        branchId: currentBranch,
        page: 1,
        limit: 20,
      });

      // Ignore stale response if branch changed while polling
      if (this.activeBranchId !== currentBranch) return;

      const items = Array.isArray(res?.items) ? res.items : [];
      const matching = items.filter((item) => {
        const orderBranchId = Number(item.branch_id ?? item.assigned_branch_id ?? res.authorizedBranchId ?? 0);
        return !orderBranchId || orderBranchId === currentBranch;
      });

      // Seed existing orders on initial load so no sound plays for old orders
      if (this.initializedForBranch !== currentBranch) {
        for (const item of matching) {
          const key = String(item.order_id ?? item.id ?? item.order_no ?? '');
          if (key) this.seenOrderIds.add(key);
        }
        this.initializedForBranch = currentBranch;
        return;
      }

      const fresh: IncomingOnlineOrder[] = [];
      for (const item of matching) {
        const id = Number(item.order_id ?? item.id ?? 0);
        const key = String(id || item.order_no || '');
        if (!key || this.seenOrderIds.has(key)) continue;
        this.seenOrderIds.add(key);

        fresh.push({
          id,
          orderNo: String(item.order_no || item.invoice_no || `ONL-${id}`),
          amount: Number(item.grand_total ?? item.total_amount ?? item.amount ?? 0),
          storeName: String(item.branch_name || item.assigned_branch_name || this.branchLabel),
          branchId: currentBranch,
          customerName: String(item.customer_name || 'Customer'),
          receivedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        });
      }

      if (fresh.length > 0) {
        for (const cb of this.listeners) {
          cb(fresh);
        }
      }
    } catch {
      // Transient network errors are ignored; next interval retries cleanly without duplicates
    } finally {
      this.inFlight = false;
    }
  }
}

export const orderNotificationService = new OrderNotificationService();
