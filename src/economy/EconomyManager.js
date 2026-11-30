import { Transaction } from './Transaction.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Centralized Bangladeshi Taka (৳) economy manager.
 * Guarantees integer currency values, zero negative balances, and duplicate job-reward prevention.
 */
export class EconomyManager {
  /**
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   */
  constructor(gameState, events) {
    this.state = gameState;
    this.events = events;

    /** @type {Transaction[]} */
    this.transactions = [];
    /** @type {Set<string>} */
    this._rewardedJobIds = new Set();
    this._txCounter = 0;
  }

  /** @returns {number} */
  getBalance() {
    return this.state.money;
  }

  /** @param {number} amount */
  canAfford(amount) {
    return Number.isFinite(amount) && amount >= 0 && this.state.money >= Math.round(amount);
  }

  /**
   * Add integer BDT to player balance.
   * @param {number} amount
   * @param {string} [description='Income']
   * @param {'JOB_REWARD'|'ADJUSTMENT'} [type='ADJUSTMENT']
   * @param {string | null} [refId=null]
   * @returns {{ ok: boolean, reason?: string, balance: number, transaction?: Transaction }}
   */
  addMoney(amount, description = 'Income', type = 'ADJUSTMENT', refId = null) {
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, reason: 'Invalid transaction amount', balance: this.state.money };
    }
    const intAmount = Math.round(amount);
    if (intAmount <= 0) {
      return { ok: false, reason: 'Invalid transaction amount', balance: this.state.money };
    }

    const prev = this.state.money;
    this.state.money += intAmount;

    const tx = new Transaction({
      id: `tx_${++this._txCounter}`,
      type,
      amount: intAmount,
      description,
      timestamp: Date.now(),
      refId,
      balanceAfter: this.state.money,
    });
    this.transactions.push(tx);

    this.events.emit(GAMEPLAY_EVENTS.MONEY_CHANGED, {
      prevBalance: prev,
      balance: this.state.money,
      delta: intAmount,
      transaction: tx,
    });

    return { ok: true, balance: this.state.money, transaction: tx };
  }

  /**
   * Pay out a job reward once and only once per job ID.
   * @param {string} jobId
   * @param {number} amount
   * @param {string} description
   */
  rewardJob(jobId, amount, description) {
    if (!jobId) {
      return { ok: false, reason: 'Missing job ID', balance: this.state.money };
    }
    if (this._rewardedJobIds.has(jobId)) {
      return { ok: false, reason: 'Duplicate job reward blocked', balance: this.state.money };
    }
    const res = this.addMoney(amount, description, 'JOB_REWARD', jobId);
    if (res.ok) {
      this._rewardedJobIds.add(jobId);
    }
    return res;
  }

  /**
   * Deduct integer BDT if sufficient funds exist.
   * @param {number} amount
   * @param {string} description
   * @param {'SHOP_PURCHASE'|'SERVICE_FEE'|'ADJUSTMENT'} [type='SHOP_PURCHASE']
   * @param {string | null} [refId=null]
   */
  spendMoney(amount, description, type = 'SHOP_PURCHASE', refId = null) {
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, reason: 'Invalid transaction amount', balance: this.state.money };
    }
    const intAmount = Math.round(amount);
    if (intAmount <= 0) {
      return { ok: false, reason: 'Invalid transaction amount', balance: this.state.money };
    }
    if (this.state.money < intAmount) {
      return { ok: false, reason: 'Insufficient funds', balance: this.state.money };
    }

    const prev = this.state.money;
    this.state.money -= intAmount;
    this.state.stats.totalSpent += intAmount;

    const tx = new Transaction({
      id: `tx_${++this._txCounter}`,
      type,
      amount: -intAmount,
      description,
      timestamp: Date.now(),
      refId,
      balanceAfter: this.state.money,
    });
    this.transactions.push(tx);

    this.events.emit(GAMEPLAY_EVENTS.MONEY_CHANGED, {
      prevBalance: prev,
      balance: this.state.money,
      delta: -intAmount,
      transaction: tx,
    });

    return { ok: true, balance: this.state.money, transaction: tx };
  }

  /** @returns {Transaction[]} */
  getTransactions() {
    return [...this.transactions];
  }
}
