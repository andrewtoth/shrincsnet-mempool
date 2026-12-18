import { Common } from '../../api/common';
import { TransactionFlags } from '../../mempool.interfaces';
import { IEsploraApi } from '../../api/bitcoin/esplora-api.interface';

describe('SHRINCSnet tapscript relay limits', () => {
  const key = '42' + '80' + '00'.repeat(65);
  const shrincs = '30' + '00'.repeat(48) + 'd2';

  test.each(['ac', 'ad', 'ba'])('P-521 before opcode %s', opcode => {
    expect(Common.tapscriptStackLimit(key + opcode, 6999)).toBe(80);
    expect(Common.tapscriptStackLimit(key + opcode, 7000)).toBe(133);
    expect(Common.tapscriptStackLimit(key + opcode)).toBe(133);
  });

  test('SHRINCS takes precedence for a mixed script', () => {
    const script = '20' + '00'.repeat(32) + 'ad' + key + 'ad' + shrincs;
    expect(Common.tapscriptFeatures(script)).toEqual({ p521: true, shrincs: true });
    expect(Common.tapscriptStackLimit(script, 7000)).toBe(5778);
  });

  test.each(['v1_p2tr', 'v2_p2mr'])('classify %s spends by leaf and height, skipping the annex', type => {
    const input = {
      prevout: { scriptpubkey_type: type },
      witness: ['00'.repeat(132) + '81', key + 'ac', 'c1' + '00'.repeat(32), '50aa'],
    } as IEsploraApi.Vin;
    const flags = Common.setTapscriptFlags(0n, input, 7000);
    expect(flags & TransactionFlags.p521_tapscript).toBeTruthy();
    expect(flags & TransactionFlags.sighash_acp).toBeTruthy();
    expect(Common.setTapscriptFlags(0n, input, 6999) & TransactionFlags.p521_tapscript).toBe(0n);
    input.witness[2] = 'c5' + '00'.repeat(32);
    expect(Common.setTapscriptFlags(0n, input, 7000)).toBe(0n);
  });

  test('skip pushed opcodes and require an adjacent check', () => {
    for (const script of ['4e45000000' + key + 'acd2', key + '75ac', key + '4d01', '20' + 'd2'.repeat(32) + 'ac']) {
      expect(Common.tapscriptStackLimit(script, 7000)).toBe(80);
    }
  });
});
