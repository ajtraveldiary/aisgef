import type { Lang } from '../i18n';

/**
 * Who a publication belongs to: the federation itself (all-India) or one state / union territory
 * organisation. The code is stored in the database and used in addresses (/publications?state=kerala),
 * so never change an existing code; names can be corrected freely.
 */
export type StateInfo = { code: string; en: string; hi: string; kind: 'national' | 'state' | 'ut' };

export const NATIONAL = 'national';

export const STATES: StateInfo[] = [
  { code: NATIONAL, en: 'All-India (federation)', hi: 'अखिल भारतीय (महासंघ)', kind: 'national' },
  { code: 'andhra-pradesh', en: 'Andhra Pradesh', hi: 'आंध्र प्रदेश', kind: 'state' },
  { code: 'arunachal-pradesh', en: 'Arunachal Pradesh', hi: 'अरुणाचल प्रदेश', kind: 'state' },
  { code: 'assam', en: 'Assam', hi: 'असम', kind: 'state' },
  { code: 'bihar', en: 'Bihar', hi: 'बिहार', kind: 'state' },
  { code: 'chhattisgarh', en: 'Chhattisgarh', hi: 'छत्तीसगढ़', kind: 'state' },
  { code: 'goa', en: 'Goa', hi: 'गोवा', kind: 'state' },
  { code: 'gujarat', en: 'Gujarat', hi: 'गुजरात', kind: 'state' },
  { code: 'haryana', en: 'Haryana', hi: 'हरियाणा', kind: 'state' },
  { code: 'himachal-pradesh', en: 'Himachal Pradesh', hi: 'हिमाचल प्रदेश', kind: 'state' },
  { code: 'jharkhand', en: 'Jharkhand', hi: 'झारखंड', kind: 'state' },
  { code: 'karnataka', en: 'Karnataka', hi: 'कर्नाटक', kind: 'state' },
  { code: 'kerala', en: 'Kerala', hi: 'केरल', kind: 'state' },
  { code: 'madhya-pradesh', en: 'Madhya Pradesh', hi: 'मध्य प्रदेश', kind: 'state' },
  { code: 'maharashtra', en: 'Maharashtra', hi: 'महाराष्ट्र', kind: 'state' },
  { code: 'manipur', en: 'Manipur', hi: 'मणिपुर', kind: 'state' },
  { code: 'meghalaya', en: 'Meghalaya', hi: 'मेघालय', kind: 'state' },
  { code: 'mizoram', en: 'Mizoram', hi: 'मिज़ोरम', kind: 'state' },
  { code: 'nagaland', en: 'Nagaland', hi: 'नागालैंड', kind: 'state' },
  { code: 'odisha', en: 'Odisha', hi: 'ओडिशा', kind: 'state' },
  { code: 'punjab', en: 'Punjab', hi: 'पंजाब', kind: 'state' },
  { code: 'rajasthan', en: 'Rajasthan', hi: 'राजस्थान', kind: 'state' },
  { code: 'sikkim', en: 'Sikkim', hi: 'सिक्किम', kind: 'state' },
  { code: 'tamil-nadu', en: 'Tamil Nadu', hi: 'तमिलनाडु', kind: 'state' },
  { code: 'telangana', en: 'Telangana', hi: 'तेलंगाना', kind: 'state' },
  { code: 'tripura', en: 'Tripura', hi: 'त्रिपुरा', kind: 'state' },
  { code: 'uttar-pradesh', en: 'Uttar Pradesh', hi: 'उत्तर प्रदेश', kind: 'state' },
  { code: 'uttarakhand', en: 'Uttarakhand', hi: 'उत्तराखंड', kind: 'state' },
  { code: 'west-bengal', en: 'West Bengal', hi: 'पश्चिम बंगाल', kind: 'state' },
  { code: 'andaman-nicobar', en: 'Andaman and Nicobar Islands', hi: 'अंडमान और निकोबार द्वीपसमूह', kind: 'ut' },
  { code: 'chandigarh', en: 'Chandigarh', hi: 'चंडीगढ़', kind: 'ut' },
  { code: 'dadra-nagar-haveli-daman-diu', en: 'Dadra and Nagar Haveli and Daman and Diu', hi: 'दादरा और नगर हवेली और दमन और दीव', kind: 'ut' },
  { code: 'delhi', en: 'Delhi', hi: 'दिल्ली', kind: 'ut' },
  { code: 'jammu-kashmir', en: 'Jammu and Kashmir', hi: 'जम्मू और कश्मीर', kind: 'ut' },
  { code: 'ladakh', en: 'Ladakh', hi: 'लद्दाख', kind: 'ut' },
  { code: 'lakshadweep', en: 'Lakshadweep', hi: 'लक्षद्वीप', kind: 'ut' },
  { code: 'puducherry', en: 'Puducherry', hi: 'पुडुचेरी', kind: 'ut' },
];

const BY_CODE = new Map(STATES.map((s) => [s.code, s]));

export function getState(code: string): StateInfo | undefined {
  return BY_CODE.get(code);
}

export function isStateCode(code: string): boolean {
  return BY_CODE.has(code);
}

export function stateName(code: string, lang: Lang): string {
  const s = BY_CODE.get(code) ?? BY_CODE.get(NATIONAL)!;
  return lang === 'hi' ? s.hi : s.en;
}
