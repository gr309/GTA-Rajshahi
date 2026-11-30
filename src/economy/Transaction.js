/**
 * Immutable ledger record representing a single BDT (৳) economy transaction.
 */
export class Transaction {
  /**
   * @param {{
   *   id: string,
   *   type: 'JOB_REWARD' | 'SHOP_PURCHASE' | 'SERVICE_FEE' | 'ADJUSTMENT',
   *   amount: number,
   *   description: string,
   *   timestamp: number,
   *   refId?: string | null,
   *   balanceAfter: number
   * }} params
   */
  constructor({ id, type, amount, description, timestamp, refId = null, balanceAfter }) {
    this.id = id;
    this.type = type;
    this.amount = amount;
    this.description = description;
    this.timestamp = timestamp;
    this.refId = refId;
    this.balanceAfter = balanceAfter;
  }
}
