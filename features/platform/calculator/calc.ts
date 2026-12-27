// The business calculators of the dashboard. Pure: every tool is a list of inputs and a function to labelled results.
export type Field = { key: string; label: string; def?: number; options?: [number, string][] }
export type Row = { label: string; value: number | null; kind?: 'money' | 'pct' | 'num'; strong?: boolean }
export type Tool = { id: string; title: string; note: string; fields: Field[]; run: (v: Record<string, number>) => Row[] }

/** a / b, or null (shown as "-") when there is nothing to divide by */
const div = (a: number, b: number) => (b > 0 ? a / b : null)
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null)
const money = (label: string, value: number | null, strong = false): Row => ({ label, value, strong })
const percent = (label: string, value: number | null): Row => ({ label, value, kind: 'pct' })
const num = (label: string, value: number | null): Row => ({ label, value, kind: 'num' })
const f = (key: string, label: string, def = 0): Field => ({ key, label, def })

export const TOOLS: Tool[] = [
  {
    id: 'pl',
    title: 'Profit & Loss',
    note: 'Enter amounts for one period (a month or a year), without GST.',
    fields: [
      f('sales', 'Gross sales (turnover)'), f('returns', 'Returns and discounts'), f('otherIncome', 'Other income'),
      f('product', 'Product / material cost'), f('packaging', 'Packaging'), f('freight', 'Inward freight and printing'),
      f('marketing', 'Marketing and ads'), f('delivery', 'Delivery / courier'), f('gateway', 'Payment gateway and marketplace fees'),
      f('salary', 'Salaries'), f('rent', 'Rent and utilities'), f('software', 'Software and hosting'), f('otherOpex', 'Other expenses'),
      f('depreciation', 'Depreciation'), f('amortization', 'Amortization'), f('interest', 'Interest'), f('taxRate', 'Income tax rate %'),
    ],
    run: (v) => {
      const revenue = v.sales! - v.returns!
      const cogs = v.product! + v.packaging! + v.freight!
      const gross = revenue - cogs
      const opex = v.marketing! + v.delivery! + v.gateway! + v.salary! + v.rent! + v.software! + v.otherOpex!
      const ebitda = gross - opex + v.otherIncome!
      const da = v.depreciation! + v.amortization!
      const ebit = ebitda - da
      const pbt = ebit - v.interest!
      const tax = Math.max(0, pbt) * (v.taxRate! / 100)
      const net = pbt - tax
      return [
        money('Revenue (net sales)', revenue), money('COGS', cogs), money('Gross profit', gross, true), percent('Gross margin', pct(gross, revenue)),
        money('OPEX', opex), money('EBITDA', ebitda, true), money('Depreciation + amortization (D&A)', da), money('EBIT (operating profit)', ebit),
        money('Profit before tax', pbt), money('Income tax', tax), money('Net profit (net income)', net, true),
        percent('Operating margin', pct(ebit, revenue)), percent('Net margin', pct(net, revenue)),
      ]
    },
  },
  {
    id: 'cash',
    title: 'Cash flow & runway',
    note: 'Money that actually moved in one month.',
    fields: [
      f('opening', 'Cash at the start'), f('received', 'Received from customers'), f('paid', 'Paid to suppliers and expenses'), f('taxes', 'Taxes paid'),
      f('capex', 'CapEx (equipment, assets bought)'), f('sold', 'Assets sold'), f('invested', 'Owner / investor money in'), f('loanIn', 'Loan received'),
      f('loanOut', 'Loan repaid with interest'), f('drawings', 'Drawings / dividends'),
    ],
    run: (v) => {
      const operating = v.received! - v.paid! - v.taxes!
      const investing = v.sold! - v.capex!
      const financing = v.invested! + v.loanIn! - v.loanOut! - v.drawings!
      const closing = v.opening! + operating + investing + financing
      // burn is what the business itself loses: fresh loans and investment do not count
      const burn = Math.max(0, -(operating + investing))
      return [
        money('Operating cash flow', operating), money('Investing cash flow', investing), money('Financing cash flow', financing),
        money('Net cash flow', closing - v.opening!, true), money('Cash at the end', closing, true), money('Free cash flow', operating - v.capex!),
        money('Monthly burn rate', burn), num('Runway in months (blank: not burning cash)', div(Math.max(0, closing), burn)),
      ]
    },
  },
  {
    id: 'unit',
    title: 'Product pricing',
    note: 'One order of one product. The price includes GST; costs are without it.',
    fields: [
      f('price', 'Selling price (with GST)'), f('gst', 'GST rate %', 18), f('cost', 'Product cost'), f('packaging', 'Packaging'), f('shipping', 'Shipping you pay'),
      f('gateway', 'Payment gateway %', 2), f('commission', 'Marketplace commission %'), f('ads', 'Ad cost per order'), f('rto', 'Returned / undelivered orders %'),
      f('rtoCost', 'Cost of one returned order'), f('target', 'Profit margin you want %', 20),
    ],
    run: (v) => {
      const taxFactor = 1 + v.gst! / 100
      const exGst = v.price! / taxFactor
      const fees = v.price! * ((v.gateway! + v.commission!) / 100)
      const delivered = 1 - Math.min(v.rto!, 100) / 100
      // every order pays for its ad; only delivered ones earn and use up a product
      const lost = (1 - delivered) * v.rtoCost!
      const direct = v.cost! + v.packaging! + v.shipping!
      const profit = delivered * (exGst - direct - fees) - lost - v.ads!
      const beforeAds = profit + v.ads!
      const perRupee = delivered * (1 / taxFactor - (v.gateway! + v.commission!) / 100 - v.target! / 100 / taxFactor)
      return [
        money('Price without GST', exGst), money('GST in the price', v.price! - exGst), money('Gateway and commission', fees),
        money('Profit per order', profit, true), percent('Margin on price without GST', pct(profit, delivered * exGst)),
        money('Highest ad cost per order before a loss', Math.max(0, beforeAds)), num('Break-even ROAS', div(v.price!, beforeAds)),
        money('Price needed for your margin (with GST)', perRupee > 0 ? (delivered * direct + lost + v.ads!) / perRupee : null),
      ]
    },
  },
  {
    id: 'gst',
    title: 'GST',
    note: 'Check the rate of your product with your CA. Input credit applies only if you are GST registered.',
    fields: [
      f('amount', 'Sale amount'), f('rate', 'GST rate %', 18),
      { key: 'included', label: 'The sale amount', def: 0, options: [[0, 'is without GST'], [1, 'already includes GST']] },
      { key: 'inter', label: 'Buyer is', def: 0, options: [[0, 'in your state (CGST + SGST)'], [1, 'in another state (IGST)']] },
      f('inputGst', 'GST you paid on purchases (input credit)'),
    ],
    run: (v) => {
      const base = v.included ? v.amount! / (1 + v.rate! / 100) : v.amount!
      const tax = base * (v.rate! / 100)
      return [
        money('Taxable value', base), money('CGST', v.inter ? 0 : tax / 2), money('SGST', v.inter ? 0 : tax / 2), money('IGST', v.inter ? tax : 0),
        money('Total GST', tax, true), money('Invoice total', base + tax, true),
        money('GST to pay after input credit', Math.max(0, tax - v.inputGst!)), money('Credit carried forward', Math.max(0, v.inputGst! - tax)),
      ]
    },
  },
  {
    id: 'roi',
    title: 'ROI & break-even',
    note: 'ROI for money put in; break-even for a product and your fixed monthly costs.',
    fields: [
      f('invest', 'Amount invested'), f('back', 'Amount got back'), f('months', 'Over how many months', 12),
      f('fixed', 'Fixed costs per month'), f('price', 'Price per unit'), f('variable', 'Variable cost per unit'),
    ],
    run: (v) => {
      const contribution = v.price! - v.variable!
      const units = contribution > 0 ? Math.ceil(v.fixed! / contribution) : null
      const gain = v.back! - v.invest!
      return [
        money('Gain or loss', gain), percent('ROI', pct(gain, v.invest!)),
        percent('ROI per year', v.invest! > 0 && v.months! > 0 && v.back! >= 0 ? ((v.back! / v.invest!) ** (12 / v.months!) - 1) * 100 : null),
        money('Profit on each unit (contribution)', contribution), num('Break-even units per month', units),
        money('Break-even sales per month', units === null ? null : units * v.price!, true),
      ]
    },
  },
  {
    id: 'dep',
    title: 'Depreciation',
    note: 'Straight line and written down value. The Income Tax Act has its own rates for tax filing.',
    fields: [f('cost', 'Cost of the asset'), f('salvage', 'Value at the end'), f('life', 'Useful life in years', 5), f('wdv', 'WDV rate %', 15), f('year', 'Show year number', 1)],
    run: (v) => {
      const life = Math.max(0, Math.round(v.life!))
      const year = Math.max(1, Math.round(v.year!))
      const yearly = life ? Math.max(0, v.cost! - v.salvage!) / life : null
      const rate = Math.min(v.wdv!, 100) / 100
      const start = v.cost! * (1 - rate) ** (year - 1)
      return [
        money('Straight line: each year', yearly),
        money('Straight line: book value after that year', yearly === null ? null : v.cost! - yearly * Math.min(year, life)),
        money('WDV: depreciation in that year', start * rate, true), money('WDV: book value after that year', start * (1 - rate)),
      ]
    },
  },
  {
    id: 'emi',
    title: 'Loan EMI',
    note: 'Reducing-balance loan.',
    fields: [f('loan', 'Loan amount'), f('rate', 'Interest % per year', 12), f('months', 'Months', 12)],
    run: (v) => {
      const n = Math.round(v.months!)
      const r = v.rate! / 1200
      const emi = n > 0 ? (r > 0 ? (v.loan! * r) / (1 - (1 + r) ** -n) : v.loan! / n) : null
      return [money('EMI per month', emi, true), money('Total you pay', emi === null ? null : emi * n), money('Total interest', emi === null ? null : emi * n - v.loan!)]
    },
  },
]

/** + - * / % ( ) without eval. % after a number means "divided by 100". null when the text is not a sum. */
export function evaluate(text: string): number | null {
  const tokens = text.replace(/[,₹\s]/g, '').replace(/×/g, '*').replace(/÷/g, '/').match(/\d*\.?\d+|./g) ?? []
  let i = 0
  const value = (): number => {
    const t = tokens[i++]
    if (t === '-') return -value()
    if (t === '+') return value()
    let n: number
    if (t === '(') {
      n = sum()
      if (tokens[i++] !== ')') return NaN
    } else n = t && /\d/.test(t) ? Number(t) : NaN
    while (tokens[i] === '%') { i++; n /= 100 }
    return n
  }
  const product = (): number => {
    let n = value()
    while (tokens[i] === '*' || tokens[i] === '/') n = tokens[i++] === '*' ? n * value() : n / value()
    return n
  }
  const sum = (): number => {
    let n = product()
    while (tokens[i] === '+' || tokens[i] === '-') n = tokens[i++] === '+' ? n + product() : n - product()
    return n
  }
  if (!tokens.length || tokens.length > 500) return null
  const result = sum()
  return i === tokens.length && Number.isFinite(result) ? result : null
}
