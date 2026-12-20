// 전자책 상품 목록. 가격은 여기 한 곳에서만 바꿔요 (달러).
// file 은 버셀 비공개 저장소(Blob)에 올린 PDF 파일 이름과 똑같아야 해요.
export const FILES = {
  'three-kids': { title: 'Three Kids and a Flat Belly', file: 'Three_Kids_and_a_Flat_Belly_EN.pdf' },
  'six-weeks': { title: 'Natural Recovery: Your First 6 Weeks', file: 'Natural_Recovery_First_6_Weeks_EN.pdf' },
  husband: { title: 'A Postpartum Guide for Husbands', file: 'Postpartum_Guide_for_Husbands_EN.pdf' },
};

export const PRODUCTS = {
  'three-kids': { name: 'Three Kids and a Flat Belly (PDF e-book)', price: '19.00', files: ['three-kids'] },
  'six-weeks': { name: 'Natural Recovery: Your First 6 Weeks (PDF e-book)', price: '14.00', files: ['six-weeks'] },
  husband: { name: 'A Postpartum Guide for Husbands (PDF e-book)', price: '9.00', files: ['husband'] },
  bundle: { name: 'WomenCore Recovery Bundle (3 PDF e-books)', price: '35.00', files: ['three-kids', 'six-weeks', 'husband'] },
};

export const CURRENCY = 'USD';
