import type { Fact, LedgerScenario, Row, Scope } from './types.ts';

// 查余额和购物预览必须看同一本账，否则客户刚查到的钱可能与结算卡看到的不同。
const balances: Row[] = [
  { wallet: 'alipay', amount: '5000.00' },
  { wallet: 'bank', amount: '45000.00' },
];

export function readBalances(scope: Scope, scenario: LedgerScenario = 'normal'): Extract<Fact, { kind: 'balances' }> {
  const fact: Extract<Fact, { kind: 'balances' }> = {
    kind: 'balances', scope, rows: [], missing: [], source: 'demo-wallets', asOf: '2026-01-01T00:00:00Z',
  };
  // 先按本次指定的范围选钱包，再记录各自的读取结果。只查支付宝时，银行卡超时不会产生缺项。
  for (const row of balances) {
    if (scope !== 'all' && scope !== row.wallet) continue;
    if (row.wallet === 'bank' && scenario === 'bank_timeout') {
      // 将超时的钱包列入 missing，保留“金额未知”这条信息。后面的求和工具会检查这个数组。
      fact.missing.push({ wallet: row.wallet, reason: 'timeout' });
    } else {
      fact.rows.push({ ...row });
    }
  }
  return fact;
}

// 金额在消息里用元的十进制字符串，在比较和求和时统一用整数分。
export function toCents(yuan: string): bigint {
  const [whole, decimal = ''] = yuan.split('.');
  return BigInt(whole) * 100n + BigInt(decimal.padEnd(2, '0'));
}

export function sumBalances(rows: Row[]): string {
  const total = rows.reduce((sum, row) => sum + toCents(row.amount), 0n);
  return `${total / 100n}.${String(total % 100n).padStart(2, '0')}`;
}
