'use strict';

/**
 * Аналітика кошиків замовлень: Apriori по транзакціях (книги в замовленні).
 * Кластеризація покупців — Python pipeline (analytics/customer_segmentation).
 */

function normalizeOrdersFromSnapshot(snapshot) {
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

function buildBookIdTransactions(orders) {
  const transactions = [];
  const idToMeta = new Map();

  for (const o of orders) {
    const items = Array.isArray(o.items) ? o.items : [];
    const seen = new Set();
    const ids = [];
    for (const it of items) {
      const bid = it.id != null ? String(it.id) : '';
      if (!bid || seen.has(bid)) continue;
      seen.add(bid);
      ids.push(bid);
      if (!idToMeta.has(bid)) {
        idToMeta.set(bid, {
          title: it.title || bid,
          author: it.author || '',
        });
      }
    }
    if (ids.length > 0) transactions.push(ids);
  }

  return { transactions, idToMeta };
}

/**
 * Apriori: часті одиночні елементи та пари; правила виду {A} → {B}.
 * minSupport, minConfidence — у діапазоні [0, 1] відносно кількості транзакцій.
 */
function mineAssociationRules(transactions, minSupport, minConfidence) {
  const n = transactions.length;
  if (n === 0) {
    return { rules: [], frequentItemsets: [], transactionCount: 0 };
  }

  const itemCounts = new Map();
  for (const t of transactions) {
    const uniq = [...new Set(t)];
    for (const it of uniq) {
      itemCounts.set(it, (itemCounts.get(it) || 0) + 1);
    }
  }

  const L1 = [];
  for (const [item, count] of itemCounts) {
    const sup = count / n;
    if (sup >= minSupport) {
      L1.push({ items: [item], support: sup, transactionCount: count });
    }
  }

  const frequentSet = new Set(L1.map((x) => x.items[0]));
  const pairCounts = new Map();

  for (const t of transactions) {
    const uniq = [...new Set(t)]
      .filter((x) => frequentSet.has(x))
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    for (let i = 0; i < uniq.length; i++) {
      for (let j = i + 1; j < uniq.length; j++) {
        const key = `${uniq[i]}|||${uniq[j]}`;
        pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
      }
    }
  }

  const L2 = [];
  for (const [key, count] of pairCounts) {
    const sup = count / n;
    if (sup >= minSupport) {
      const [a, b] = key.split('|||');
      L2.push({ items: [a, b], support: sup, transactionCount: count });
    }
  }

  const rules = [];
  for (const { items: [a, b], support: supAB } of L2) {
    const cntA = itemCounts.get(a) || 0;
    const cntB = itemCounts.get(b) || 0;
    const supA = cntA / n;
    const supB = cntB / n;
    const confAB = supA > 0 ? supAB / supA : 0;
    const confBA = supB > 0 ? supAB / supB : 0;
    const lift = supA * supB > 0 ? supAB / (supA * supB) : 0;

    if (confAB >= minConfidence) {
      rules.push({
        antecedent: [a],
        consequent: [b],
        support: supAB,
        confidence: confAB,
        lift,
      });
    }
    if (confBA >= minConfidence) {
      rules.push({
        antecedent: [b],
        consequent: [a],
        support: supAB,
        confidence: confBA,
        lift,
      });
    }
  }

  rules.sort((r1, r2) => r2.lift - r1.lift || r2.confidence - r1.confidence);

  return {
    rules,
    frequentItemsets: [...L1, ...L2],
    transactionCount: n,
  };
}

module.exports = {
  normalizeOrdersFromSnapshot,
  buildBookIdTransactions,
  mineAssociationRules,
};
