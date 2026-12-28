// probability.js - Single value probability calculator

window.ProbabilityCalculator = {
  UPGRADE_CONFIG: {
    0: { p: 0, q: 1, maxRare: 0 },
    1: { p: 0.05, q: 0.95, maxRare: 1 },
    2: { p: 0.10, q: 0.90, maxRare: 1 },
    3: { p: 0.10, q: 0.90, maxRare: 4 }
  },

  getPoolSize: function(Nc, Nu) {
    return 2 * Nc + Nu;
  },

  solve: function(slotsRemaining, Nr, Nu, Nc, canRollRare, upgrade, NrAsked, NuAsked, NcAsked, memo = new Map()) {
    const key = `${slotsRemaining},${Nr},${Nu},${Nc},${canRollRare ? 1 : 0},${NrAsked},${NuAsked},${NcAsked}`;
    if (memo.has(key)) return memo.get(key);

    const asked = NrAsked + NuAsked + NcAsked;
    if (
      asked > slotsRemaining ||
      (NrAsked > 0 && (!canRollRare || Nr < NrAsked)) ||
      NuAsked > Nu ||
      NcAsked > Nc
    ) {
      return 0;
    }
    if (asked === 0) return 1;
    if (slotsRemaining === 0) return 0;

    const S = this.getPoolSize(Nc, Nu);
    const p = canRollRare && Nr > 0 ? this.UPGRADE_CONFIG[upgrade].p : 0;
    const q = 1 - p;
    const nextSlots = slotsRemaining - 1;
    let result = 0;

    if (Nr > 0 && p > 0) {
      // A rare draw preserves upgrade 3's chain only while rares remain.
      const nextCanRollRare = upgrade === 3 && Nr > 1;

      if (NrAsked > 0) {
        result += p * NrAsked / Nr * this.solve(
          nextSlots, Nr - 1, Nu, Nc, nextCanRollRare, upgrade,
          NrAsked - 1, NuAsked, NcAsked, memo
        );
      }
      if (Nr > NrAsked) {
        result += p * (Nr - NrAsked) / Nr * this.solve(
          nextSlots, Nr - 1, Nu, Nc, nextCanRollRare, upgrade,
          NrAsked, NuAsked, NcAsked, memo
        );
      }
    }

    if (S > 0 && q > 0) {
      // This draw consumes the single opportunity for upgrades 1-2 and
      // permanently breaks the chain for upgrade 3.
      const nextCanRollRare = false;

      if (NuAsked > 0) {
        result += q * NuAsked / S * this.solve(
          nextSlots, Nr, Nu - 1, Nc, nextCanRollRare, upgrade,
          NrAsked, NuAsked - 1, NcAsked, memo
        );
      }
      if (Nu > NuAsked) {
        result += q * (Nu - NuAsked) / S * this.solve(
          nextSlots, Nr, Nu - 1, Nc, nextCanRollRare, upgrade,
          NrAsked, NuAsked, NcAsked, memo
        );
      }
      if (NcAsked > 0) {
        result += q * 2 * NcAsked / S * this.solve(
          nextSlots, Nr, Nu, Nc - 1, nextCanRollRare, upgrade,
          NrAsked, NuAsked, NcAsked - 1, memo
        );
      }
      if (Nc > NcAsked) {
        result += q * 2 * (Nc - NcAsked) / S * this.solve(
          nextSlots, Nr, Nu, Nc - 1, nextCanRollRare, upgrade,
          NrAsked, NuAsked, NcAsked, memo
        );
      }
    }

    memo.set(key, result);
    return result;
  },

  calculateProbabilities: function(Nr, Nu, Nc, upgrade, slotsAvailable, slotsSelected, NrAsked, NuAsked, NcAsked) {
    if (Nr < 0 || Nu < 0 || Nc < 0) throw new Error('Affix counts cannot be negative');
    if (slotsSelected > slotsAvailable) throw new Error('Cannot select more slots than available');
    if (NrAsked + NuAsked + NcAsked !== slotsSelected) throw new Error('Requested affix count does not match slots selected');
    if (slotsSelected === 0) return 0;

    const canRollRare = upgrade > 0 && Nr > 0;
    return this.solve(
      slotsAvailable, Nr, Nu, Nc, canRollRare, upgrade, NrAsked, NuAsked, NcAsked, new Map()
    );
  }
};
