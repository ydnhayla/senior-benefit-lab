/* 어르신 혜택·경로우대 진단소 — 계산 엔진 단위 테스트 (python3 tests/run.py 로 실행) */
'use strict';

var L = (typeof module === 'object' && module.exports) ? module.exports : require('../assets/js/calc.js');

let pass = 0;
const fails = [];

function ok(name, cond, got) {
  if (cond) { pass++; return; }
  fails.push(name + (got !== undefined ? ' (got: ' + JSON.stringify(got) + ')' : ''));
}

function eq(name, got, want) {
  ok(name + ' → ' + want, got === want, got);
}

function near(name, got, want) {
  ok(name + ' ≈ ' + want, Math.abs(got - want) < 1, got);
}

function ids(res) { return res.items.map(i => i.id); }
function item(res, id) { return res.items.find(i => i.id === id); }

/* ---------- 기본 정규화 ---------- */
const base = { birthYear: 1955, region: 'seoul', basic: 'none', pension: false, household: 1, telecom: 30000 };
const r0 = L.build(base);
eq('기본 나이', r0.profile.age, 71);
eq('지역 이름', r0.region.name, '서울');

/* ---------- 지하철 무임 ---------- */
const subway = item(r0, 'subway');
ok('지하철 무임 항목 존재', !!subway);
near('지하철 절약(월 20회×1,550×12)', subway.amount, 20 * 1550 * 12);

const young = L.build({ birthYear: 1963, region: 'seoul', subwayRides: 20 });
ok('만 63세는 지하철 무임 없음', !item(young, 'subway'), ids(young));

/* ---------- 대구는 65세에 지하철 무임 없음, 68세부터 ---------- */
const daegu65 = L.build({ birthYear: 1961, region: 'daegu' });
ok('대구 만 65세 지하철 무임 없음', !item(daegu65, 'subway'), ids(daegu65));
const daegu68 = L.build({ birthYear: 1958, region: 'daegu' });
ok('대구 만 68세 지하철 무임', !!item(daegu68, 'subway'));
ok('대구 만 68세 버스 무임 없음(72세)', !item(daegu68, 'bus'));
const daegu72 = L.build({ birthYear: 1954, region: 'daegu' });
ok('대구 만 72세 버스 무임', !!item(daegu72, 'bus'));

/* ---------- 버스 무임 지역 ---------- */
ok('서울 65세 버스 무임 없음', !item(r0, 'bus'));
const jeju = L.build({ birthYear: 1960, region: 'jeju', busRides: 10, busFare: 1200 });
ok('제주 65세 버스 무임', !!item(jeju, 'bus'));
near('제주 버스 절약', item(jeju, 'bus').amount, 10 * 1200 * 12);

const ulsan = L.build({ birthYear: 1954, region: 'ulsan', busRides: 100, busFare: 1500 });
near('울산 버스 월 60회 상한', item(ulsan, 'bus').amount, 60 * 1500 * 12);
const ulsanYoung = L.build({ birthYear: 1960, region: 'ulsan' });
ok('울산 만 66세 버스 무임 없음(70세)', !item(ulsanYoung, 'bus'));

const chungnam = L.build({ birthYear: 1948, region: 'chungnam', busRides: 100, busFare: 1400 });
near('충남 버스 하루 3회 상한(월 90회)', item(chungnam, 'bus').amount, 90 * 1400 * 12);

/* ---------- KTX ---------- */
const ktx = item(r0, 'ktx');
ok('KTX 항목 존재', !!ktx);
near('KTX 절약(2왕복×편도 5만×30%)', ktx.amount, 2 * 2 * 50000 * 0.3);
const ktxYoung = L.build({ birthYear: 1962, ktxRound: 4 });
ok('만 64세 KTX 할인 없음', !item(ktxYoung, 'ktx'));

/* ---------- 통신비 감면 ---------- */
const telPension = L.telecomDiscount({ telecom: 30000, pension: true, basic: 'none', disability: false });
eq('기초연금 감면 월액(한도 11,000)', telPension.monthly, 11000);
const telSmall = L.telecomDiscount({ telecom: 16000, pension: true, basic: 'none', disability: false });
eq('기초연금 감면 50%(16,000원)', telSmall.monthly, 8000);
const telBasic = L.telecomDiscount({ telecom: 60000, pension: false, basic: 'livelihood', disability: false });
eq('생계급여 감면 한도 33,500', telBasic.monthly, 33500);
const telBasicSmall = L.telecomDiscount({ telecom: 30000, pension: false, basic: 'livelihood', disability: false });
eq('생계급여 3만원 요금 감면(26,000+2,000)', telBasicSmall.monthly, 28000);
const telMid = L.telecomDiscount({ telecom: 60000, pension: false, basic: 'nearpoor', disability: false });
eq('차상위 감면 한도 21,500', telMid.monthly, 21500);
const telDis = L.telecomDiscount({ telecom: 40000, pension: false, basic: 'none', disability: true });
eq('장애인 감면 35%', telDis.monthly, 14000);
const telBest = L.telecomDiscount({ telecom: 60000, pension: true, basic: 'livelihood', disability: false });
eq('중복 불가 — 더 유리한 생계급여 적용', telBest.monthly, 33500);
const telNone = L.telecomDiscount({ telecom: 30000, pension: false, basic: 'none', disability: false });
eq('자격 없으면 0', telNone.monthly, 0);

/* ---------- 문화누리카드 ---------- */
const culture65 = item(L.build({ birthYear: 1958, basic: 'nearpoor' }), 'culture');
eq('문화누리 기본 15만원', culture65.amount, 150000);
const culture1964 = item(L.build({ birthYear: 1964, basic: 'nearpoor' }), 'culture');
eq('1962~1966년생 16만원', culture1964.amount, 160000);
ok('일반 가구는 문화누리 없음', !item(r0, 'culture'));

/* ---------- 에너지바우처 ---------- */
const energy1 = item(L.build({ birthYear: 1950, basic: 'medical', household: 1 }), 'energy');
eq('에너지바우처 1인', energy1.amount, 295200);
const energy4 = item(L.build({ birthYear: 1950, basic: 'livelihood', household: 4 }), 'energy');
eq('에너지바우처 4인 이상', energy4.amount, 701300);
ok('에너지바우처 65세 미만 없음', !item(L.build({ birthYear: 1964, basic: 'livelihood' }), 'energy'));

/* ---------- 치매치료관리비 ---------- */
const dem = item(L.build({ birthYear: 1945, basic: 'none', pension: true, dementia: 'medication' }), 'dementia');
eq('치매치료관리비 연 36만원', dem.amount, 360000);
ok('치매약 미복용이면 없음', !item(L.build({ birthYear: 1945, basic: 'nearpoor', dementia: 'diagnosed' }), 'dementia'));
ok('소득 자격 없으면 없음', !item(L.build({ birthYear: 1945, basic: 'none', pension: false, dementia: 'medication' }), 'dementia'));

/* ---------- 독감·건강검진 ---------- */
ok('1961년 이전 출생 독감 무료', !!item(L.build({ birthYear: 1961 }), 'flu'));
ok('1962년생 독감 없음', !item(L.build({ birthYear: 1962 }), 'flu'));
ok('만 66세 건강검진 항목', !!item(L.build({ birthYear: 1960 }), 'checkup'));
ok('만 65세 건강검진 없음', !item(L.build({ birthYear: 1961 }), 'checkup'));
ok('틀니·임플란트 65세 이상', !!item(L.build({ birthYear: 1961 }), 'dental'));

/* ---------- 돌봄·일자리 ---------- */
const job = item(L.build({ birthYear: 1955, pension: true }), 'job');
eq('노인일자리 연 활동비', job.amount, 290000 * 12);
ok('기초연금 없으면 공익활동 없음', !item(L.build({ birthYear: 1955, basic: 'none', pension: false }), 'job'));
ok('응급안전안심 독거 65세', !!item(L.build({ birthYear: 1955, alone: true }), 'emergency'));
ok('노인맞춤돌봄(독거+기초연금)', !!item(L.build({ birthYear: 1950, pension: true, alone: true }), 'care'));
ok('노인맞춤돌봄 자격 없으면 없음', !item(L.build({ birthYear: 1950, basic: 'none', pension: false, alone: true }), 'care'));

/* ---------- 합계 ---------- */
const sumRes = L.build({
  birthYear: 1950, region: 'seoul', basic: 'livelihood', pension: true, household: 2,
  telecom: 30000, subwayRides: 20, subwayFare: 1550, busRides: 10, ktxRound: 2, ktxFare: 50000
});
const t = sumRes.totals;
near('현금 합계(문화누리+에너지)', t.cash, 150000 + 407500);
near('절약 합계(지하철+KTX+통신+독감)', t.savings, 20 * 1550 * 12 + 2 * 2 * 50000 * 0.3 + 28000 * 12 + 35000);
near('총합', t.sum, t.cash + t.savings);
ok('일자리 소득은 절약 합계에서 제외', t.income === 290000 * 12 && t.savings > 0);
ok('혜택 개수는 확인 항목 제외', t.count === sumRes.items.filter(i => i.group !== 'check').length);

/* ---------- 할 일 목록 ---------- */
ok('할 일 목록 생성', sumRes.todo.length >= 3);
ok('통신비 할 일 포함', sumRes.todo.some(x => x.title.indexOf('1523') >= 0));
ok('문화누리 할 일 포함', sumRes.todo.some(x => x.title.indexOf('문화누리') >= 0));

/* ---------- 표시 도우미 ---------- */
eq('comma', L.comma(1234567), '1,234,567');
eq('won', L.won(290000), '290,000원');
eq('manwon 34만', L.manwon(340000), '34만원');
eq('manwon 1억', L.manwon(100000000), '1억원');
eq('num 문자', L.num('30,000원'), 30000);
eq('num 빈값', L.num(''), 0);

/* ---------- 극단값 ---------- */
const extreme = L.build({ birthYear: 1900, region: 'nowhere', basic: 'weird', household: 99, telecom: 9999999, subwayRides: 999, ktxRound: 999 });
ok('이상한 입력도 예외 없음', extreme && extreme.items.length > 0);
ok('출생연도 보정', extreme.profile.birthYear === 1930);
ok('지역 보정', extreme.region.name === '서울');
ok('세대원 보정', extreme.profile.household === 4);

const empty = L.build({});
ok('빈 입력도 동작', empty && Array.isArray(empty.items));

/* ---------- 결과 ---------- */
console.log('통과 ' + pass + ' / 실패 ' + fails.length);
if (fails.length) {
  fails.forEach(function (f) { console.log('  ✗ ' + f); });
  throw new Error(fails.length + '건 실패');
}
