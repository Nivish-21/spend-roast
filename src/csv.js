// Sample months are kept as plain CSV: date,time,payee,out,in,balance (rupees).
export const paise = (s) => Math.round(Number(String(s).replace(/,/g, '')) * 100);

export function readCsv(text) {
  const [, ...lines] = text.trim().split('\n');
  return lines.map((l) => {
    const [date, time, payee, out, inn, balance] = l.split(',');
    return { date, time: time || null, payee, amount: paise(out || inn), dir: out ? 'out' : 'in', balance: paise(balance) };
  });
}
