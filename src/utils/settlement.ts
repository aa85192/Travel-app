export interface Settlement {
  from: string;
  to: string;
  amount: number;
}

// Work in integer "cents" so debtor.balance -= amount doesn't accumulate
// floating-point error and leave participants owing $0.001 phantoms after
// every settlement, which made the totals never zero out.
const SCALE = 100;
const EPSILON = 1; // 1 cent

export function calculateSettlement(balances: { [participantId: string]: number }): Settlement[] {
  const settlements: Settlement[] = [];

  const debtors = Object.entries(balances)
    .map(([id, balance]) => ({ id, balance: Math.round(Math.abs(balance) * SCALE) }))
    .filter((d) => d.balance > EPSILON && balances[d.id] < 0)
    .sort((a, b) => b.balance - a.balance);

  const creditors = Object.entries(balances)
    .map(([id, balance]) => ({ id, balance: Math.round(balance * SCALE) }))
    .filter((c) => c.balance > EPSILON)
    .sort((a, b) => b.balance - a.balance);

  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const amountCents = Math.min(debtors[i].balance, creditors[j].balance);

    if (amountCents > EPSILON) {
      settlements.push({
        from: debtors[i].id,
        to: creditors[j].id,
        amount: amountCents / SCALE,
      });
    }

    debtors[i].balance -= amountCents;
    creditors[j].balance -= amountCents;

    if (debtors[i].balance <= EPSILON) i++;
    if (creditors[j].balance <= EPSILON) j++;
  }

  return settlements;
}
