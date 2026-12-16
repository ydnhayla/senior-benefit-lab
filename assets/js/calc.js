/*!
 * 어르신 혜택·경로우대 진단소 (Senior Benefit Lab) — 계산 엔진
 * 기준: 2026년 12월 16일 확인. 순수 함수만 두고 화면과 분리했습니다.
 *
 * 근거(모두 공식 자료·법령):
 *  - 「노인복지법」 제26조·시행령 제19조 [별표 1] (법률 제22020호, 2026.10.2. 시행)
 *    · 도시철도·수도권전철 무임 / 새마을·무궁화 30%(새마을은 토·공휴일 제외) / 통근열차 50%
 *    · 고궁·능원·국공립 박물관·공원·미술관 무료 / 국공립 국악원 50% 이상 / 공연장 자체 기획 50%
 *  - 코레일 자주묻는질문(공공할인): 만 65세 이상 KTX·새마을호 주중 30%, 누리로·무궁화 30%, 통근열차 50%
 *  - 궁능유적본부 「궁·능 관람 등에 관한 규정」 — 만 65세 이상 4대궁·종묘·조선왕릉 무료
 *  - 국가법령정보센터/보조금24 「취약계층 통신요금감면」
 *    · 기초연금수급자: 청구요금 50%, 월 최대 11,000원 / 생계·의료: 최대 33,500원
 *    · 주거·교육·차상위: 최대 21,500원 / 장애인·국가유공자: 35%
 *  - 문체부 2026.2.2. 보도자료 — 문화누리카드 2026년 15만원, 준고령기(1962~1966년생) 1만원 추가
 *  - 에너지바우처 2026(한국에너지공단): 1인 295,200 / 2인 407,500 / 3인 532,700 / 4인이상 701,300원
 *  - 질병관리청 예방접종도우미 — 2026-2027절기 65세 이상 인플루엔자 무료(1961.12.31. 이전 출생)
 *  - 국민건강보험공단 — 66세 이상 인지기능장애 검사(2년), 노인신체기능검사(66·70·80세),
 *    65세 이상 틀니·임플란트 본인부담 30%(틀니 7년, 임플란트 평생 2개)
 *  - 보조금24 「치매관리 서비스」 — 치매치료관리비 월 3만원(기준 중위소득 120% 이하)
 *  - 보건복지부 「노인일자리 및 사회활동 지원사업」 — 공익활동 65세 이상 기초연금수급자, 월 30시간
 *  - 보건복지부 「2026년 노인맞춤돌봄서비스 사업안내」, 「독거노인·장애인 응급안전안심서비스」
 *  - 2026년 지자체 교통 안내(서울복지포털·부산시·대구시·대전시·울산시·충남·경북·제주)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.SeniorBenefit = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ASOF = '2026년 12월 16일 확인';
  var YEAR = 2026;

  /* ============================================================
     2026년 기준값
     ============================================================ */
  var RATES = {
    culture: 150000,          // 문화누리카드 기본
    cultureSenior: 10000,     // 준고령기(1962~1966년생) 추가
    energy: [0, 295200, 407500, 532700, 701300], // 1·2·3·4인 이상
    dementiaCare: 30000,      // 치매치료관리비 월 한도
    fluShot: 35000,           // 무료 접종 1회 추정가(의료기관 유료 접종가 기준)
    telecomPensionCap: 11000, // 기초연금 수급자 월 감면 한도
    telecomPensionBase: 22000,// 50% 감면 기준선
    telecomBasicCap: 33500,   // 생계·의료급여 월 한도
    telecomMidCap: 21500,     // 주거·교육·차상위 월 한도
    telecomBasicBase: 26000,
    telecomMidBase: 11000,
    telecomDisabledRate: 0.35,
    subwayFare: 1550,         // 수도권 기본운임(지역별 차이 있음)
    busFare: 1500,
    ktxRate: 0.30,
    jobAllowance: 290000      // 노인 공익활동 월 활동비
  };

  /* 지역별 지하철 무임 기준연령과 시내버스 무임 여부 (2026년 확인) */
  var REGIONS = {
    seoul: { name: '서울', metro: true, metroAge: 65, busAge: null,
      busNote: '시내버스는 유료입니다. 지하철 무임으로 내린 뒤 버스를 타면 환승 할인 없이 전액을 냅니다.',
      extra: '만 70세 이상이 운전면허를 자진 반납하면 20만원이 충전된 교통카드를 받습니다(동주민센터).' },
    busan: { name: '부산', metro: true, metroAge: 65, busAge: null,
      busNote: '일반·마을·좌석버스와 김해·양산버스는 유료, 도시철도는 무임입니다.',
      extra: '부산은행에서 어르신 교통사랑카드를 발급받습니다.' },
    daegu: { name: '대구', metro: true, metroAge: 68, busAge: 72,
      busNote: '통합무임교통카드로 시내버스·도시철도를 함께 무임 이용합니다. 2026년 기준 도시철도 만 68세, 버스 만 72세이고 매년 1살씩 낮춰 2028년 만 70세로 맞춥니다.',
      extra: '대상 연령이 해마다 바뀌므로 발급 전 대구시 안내로 그해 기준을 확인하세요.' },
    incheon: { name: '인천', metro: true, metroAge: 65, busAge: null,
      busNote: '도시철도는 무임, 시내버스는 유료입니다.',
      extra: 'i-실버패스(버스 무임)는 2026년 시행하지 않습니다.' },
    gwangju: { name: '광주', metro: true, metroAge: 65, busAge: null,
      busNote: '도시철도 1호선은 무임, 시내버스는 유료입니다.',
      extra: '하나은행에서 어르신교통카드를 발급합니다(발급까지 약 1주일).' },
    daejeon: { name: '대전', metro: true, metroAge: 65, busAge: 70,
      busNote: '도시철도 무임은 만 65세, 시내버스 무임은 만 70세부터 별도 카드로 이용합니다.',
      extra: '교통복지카드(65세·하나은행)와 어르신 무임교통카드(70세)를 따로 발급받아야 합니다.' },
    ulsan: { name: '울산', metro: false, metroAge: null, busAge: 70, busMonthlyCap: 60,
      busNote: '도시철도가 없습니다. 시내버스는 2026년 2월 1일부터 만 70세 이상 무료이고 월 60회까지입니다(환승은 횟수에 포함되지 않음).',
      extra: '주소지 읍·면·동 행정복지센터에서 전용 교통카드를 발급받아야 무료가 적용됩니다.' },
    sejong: { name: '세종', metro: false, metroAge: null, busAge: null,
      busNote: '도시철도가 없고, 어르신 시내버스 무임 여부는 세종시 안내로 확인해야 합니다.',
      extra: '세종시 교통 담당 부서에 어르신 교통비 지원 여부를 확인하세요.' },
    gyeonggi: { name: '경기', metro: true, metroAge: 65, busAge: null,
      busNote: '수도권 전철은 무임, 시내버스는 유료입니다(G-Pass 발급 필요).',
      extra: '이천·동두천·양평은 만 70세 이상 시범 교통비 환급(연 최대 24만원, 면허 미소지자 36만원)을 합니다.' },
    gangwon: { name: '강원', metro: false, metroAge: null, busAge: null,
      busNote: '도시철도가 없습니다. 시내·농어촌버스 무임은 시·군 조례로 정합니다.',
      extra: '춘천·원주 등 시 단위에서 어르신 교통비 지원을 운영하므로 시청에서 확인하세요.' },
    chungbuk: { name: '충북', metro: false, metroAge: null, busAge: null,
      busNote: '도시철도가 없습니다. 시내버스 무임은 시·군별로 다릅니다.',
      extra: '청주 등 시 단위 어르신 교통비 지원을 시청에서 확인하세요.' },
    chungnam: { name: '충남', metro: false, metroAge: null, busAge: 75, busDailyCap: 3,
      busNote: '도시철도가 없습니다. 도 단위 시내·농어촌버스 지원은 만 75세 이상, 하루 3회까지입니다.',
      extra: '4회째부터는 일반 요금이 부과됩니다. 주소지 행정복지센터에서 신청합니다.' },
    jeonbuk: { name: '전북', metro: false, metroAge: null, busAge: null,
      busNote: '도시철도가 없습니다. 시내버스 무임은 시·군 조례로 정합니다.',
      extra: '전주 등 시 단위 어르신 교통비 지원을 시청에서 확인하세요.' },
    jeonnam: { name: '전남', metro: false, metroAge: null, busAge: null,
      busNote: '도시철도가 없습니다. 농어촌버스 지원은 군별로 다릅니다.',
      extra: '군청 교통 담당 부서에 버스비 지원 여부를 확인하세요.' },
    gyeongbuk: { name: '경북', metro: false, metroAge: null, busAge: 70,
      busNote: '도시철도가 없습니다. 도내 22개 시·군 시내·농어촌버스가 만 70세 이상 무료입니다.',
      extra: '만 70세 생일 2개월 전부터 주소지 읍·면·동에서 미리 발급받을 수 있습니다(본인 방문).' },
    gyeongnam: { name: '경남', metro: false, metroAge: null, busAge: null,
      busNote: '부산김해경전철은 유료입니다. 시내·마을버스 무임은 시·군 조례로 정합니다.',
      extra: '창원 등 시 단위 어르신 교통비 지원을 시청에서 확인하세요.' },
    jeju: { name: '제주', metro: false, metroAge: null, busAge: 65, busExclude: '급행버스·공항리무진(600·800번)',
      busNote: '도시철도가 없습니다. 만 65세 이상이면 제주교통복지카드로 간선·지선·마을·관광지순환버스가 무료입니다(급행·공항리무진 제외).',
      extra: '농협에서 제주교통복지카드를 발급받습니다.' }
  };

  /* 수급 자격 — 화면 선택지와 요율을 한 곳에서 관리 */
  var BASIC = {
    none: { name: '해당 없음', tel: 'none' },
    livelihood: { name: '생계급여', tel: 'basic' },
    medical: { name: '의료급여', tel: 'basic' },
    housing: { name: '주거급여', tel: 'mid' },
    education: { name: '교육급여', tel: 'mid' },
    nearpoor: { name: '차상위계층', tel: 'mid' }
  };

  /* ============================================================
     도우미
     ============================================================ */
  function num(v) {
    if (typeof v === 'number') { return isFinite(v) ? v : 0; }
    if (v === null || v === undefined) { return 0; }
    var s = String(v).replace(/[^0-9.\-]/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }

  function clamp(n, min, max) {
    n = num(n);
    if (n < min) { return min; }
    if (n > max) { return max; }
    return n;
  }

  function comma(n) {
    var v = Math.round(num(n));
    var neg = v < 0;
    v = Math.abs(v);
    var s = String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s;
  }

  function won(n) { return comma(n) + '원'; }

  function manwon(n) {
    var v = num(n);
    if (v >= 100000000) { return (v / 100000000).toFixed(v % 100000000 === 0 ? 0 : 1) + '억원'; }
    if (v >= 10000) {
      var units = Math.floor(v / 1000) / 10;
      return (units % 1 === 0 ? comma(units) : units.toFixed(1)) + '만원';
    }
    return comma(v) + '원';
  }

  /* ============================================================
     프로필 정규화
     ============================================================ */
  function normalize(p) {
    p = p || {};
    var birthYear = clamp(p.birthYear || 1955, 1930, 1970);
    var age = YEAR - birthYear; // 2026년 생일이 지난 기준(생일 전이면 1살 차이)
    var basic = BASIC[p.basic] ? p.basic : 'none';
    var region = REGIONS[p.region] ? p.region : 'seoul';
    var dementia = ['none', 'diagnosed', 'medication'].indexOf(p.dementia) >= 0 ? p.dementia : 'none';
    return {
      birthYear: birthYear,
      age: age,
      female: p.female === true || p.female === 'true' || p.sex === 'f',
      region: region,
      household: clamp(p.household || 1, 1, 4),
      basic: basic,
      pension: p.pension === true || p.pension === 'true',
      disability: p.disability === true || p.disability === 'true',
      alone: p.alone === true || p.alone === 'true',
      dementia: dementia,
      telecom: clamp(p.telecom === undefined ? 30000 : p.telecom, 0, 300000),
      subwayRides: clamp(p.subwayRides === undefined ? 20 : p.subwayRides, 0, 200),
      subwayFare: clamp(p.subwayFare === undefined ? RATES.subwayFare : p.subwayFare, 0, 5000),
      busRides: clamp(p.busRides === undefined ? 10 : p.busRides, 0, 200),
      busFare: clamp(p.busFare === undefined ? RATES.busFare : p.busFare, 0, 5000),
      ktxRound: clamp(p.ktxRound === undefined ? 2 : p.ktxRound, 0, 52),
      ktxFare: clamp(p.ktxFare === undefined ? 50000 : p.ktxFare, 0, 300000)
    };
  }

  /* ============================================================
     통신비 감면 (중복 불가 — 가장 유리한 한 가지)
     ============================================================ */
  function telecomDiscount(p) {
    var monthly = p.telecom;
    if (monthly <= 0) { return { monthly: 0, kind: 'none', label: '' }; }
    var candidates = [];
    if (p.basic === 'livelihood' || p.basic === 'medical') {
      candidates.push({ kind: 'basic', label: '생계·의료급여 수급자',
        monthly: Math.min(RATES.telecomBasicCap,
          RATES.telecomBasicBase + Math.max(0, monthly - RATES.telecomBasicBase) * 0.5) });
    }
    if (p.basic === 'housing' || p.basic === 'education' || p.basic === 'nearpoor') {
      candidates.push({ kind: 'mid', label: '주거·교육급여·차상위',
        monthly: Math.min(RATES.telecomMidCap,
          RATES.telecomMidBase + Math.max(0, monthly - RATES.telecomMidBase) * 0.35) });
    }
    if (p.disability) {
      candidates.push({ kind: 'disabled', label: '장애인',
        monthly: Math.min(monthly, monthly * RATES.telecomDisabledRate) });
    }
    if (p.pension) {
      candidates.push({ kind: 'pension', label: '기초연금 수급자',
        monthly: Math.min(RATES.telecomPensionCap, monthly * 0.5) });
    }
    if (!candidates.length) { return { monthly: 0, kind: 'none', label: '' }; }
    candidates.sort(function (a, b) { return b.monthly - a.monthly; });
    var best = candidates[0];
    return { monthly: Math.round(best.monthly), kind: best.kind, label: best.label };
  }

  /* ============================================================
     진단 — 적용 가능한 혜택 목록
     ============================================================ */
  function build(p) {
    p = normalize(p);
    var items = [];
    var r = REGIONS[p.region];
    var over65 = p.age >= 65;
    var over66 = p.age >= 66;
    var basicOn = p.basic !== 'none';
    var lowIncome = basicOn || p.pension;

    function add(o) { items.push(o); }

    /* ---------- 현금·바우처 ---------- */
    if (p.age >= 6 && basicOn) {
      var culture = RATES.culture + ((p.birthYear >= 1962 && p.birthYear <= 1966) ? RATES.cultureSenior : 0);
      add({
        id: 'culture', group: 'cash', amount: culture, amountLabel: won(culture) + ' (연)',
        name: '문화누리카드', tag: '현금성 바우처',
        why: '기초생활수급자·차상위계층이면 문화·여행·체육에 쓸 수 있는 연 15만원 카드를 받습니다.' +
          ((p.birthYear >= 1962 && p.birthYear <= 1966) ? ' 1962~1966년생은 준고령기 추가 1만원이 붙어 16만원입니다.' : ''),
        apply: '주민센터 방문 또는 문화누리카드 누리집·앱 (2026년 11월 30일까지 발급)',
        link: 'https://www.mnuri.kr/'
      });
    }

    if (p.age >= 65 && basicOn) {
      var energy = RATES.energy[p.household];
      add({
        id: 'energy', group: 'cash', amount: energy, amountLabel: won(energy) + ' (세대)',
        name: '에너지바우처 (냉·난방비)', tag: '현금성 바우처',
        why: '기초생활수급 세대에 만 65세 이상이 있으면 세대원 수에 따라 1인 29만 5,200원 ~ 4인 이상 70만 1,300원을 받습니다. 2026년분은 2027년 5월 31일까지 쓸 수 있습니다.',
        apply: '주민등록지 읍·면·동 주민센터 또는 복지로 (2026년 12월 31일까지 신청)',
        link: 'https://www.energyv.or.kr/'
      });
    }

    if (p.dementia === 'medication' && lowIncome) {
      add({
        id: 'dementia', group: 'cash', amount: RATES.dementiaCare * 12, amountLabel: won(RATES.dementiaCare) + '/월 (연 36만원)',
        name: '치매치료관리비', tag: '현금 지원',
        why: '치매 진단을 받고 치매치료제를 복용하면 약제비와 처방 당일 진료비 본인부담금을 월 3만원까지(연 36만원) 지원합니다. 기준 중위소득 120% 이하가 대상입니다.',
        apply: '주소지 치매안심센터(보건소) 방문 — 처방전·통장 사본·신분증',
        link: 'https://www.nhis.or.kr/'
      });
    }

    /* ---------- 교통 ---------- */
    if (r.metro && p.age >= r.metroAge && p.subwayRides > 0) {
      var subway = p.subwayRides * p.subwayFare * 12;
      add({
        id: 'subway', group: 'transit', amount: subway, amountLabel: won(subway) + ' (연 추정)',
        name: '도시철도·수도권전철 무임', tag: '교통',
        why: '만 ' + r.metroAge + '세 이상이면 ' + r.name + '의 ' + (r.metroAge > 65 ? '도시철도' : '도시철도와 수도권 전철') +
          ' 운임이 전액 면제됩니다(노인복지법 시행령 별표 1). 월 ' + p.subwayRides + '회, 편도 ' + won(p.subwayFare) + ' 기준으로 계산했습니다.',
        apply: '주민센터·지정 은행에서 우대용 교통카드 발급(신분증 지참), 1회용 우대권도 가능',
        link: 'https://www.law.go.kr/'
      });
    }

    if (r.busAge && p.age >= r.busAge && p.busRides > 0) {
      var rides = p.busRides;
      if (r.busMonthlyCap) { rides = Math.min(rides, r.busMonthlyCap); }
      if (r.busDailyCap) { rides = Math.min(rides, r.busDailyCap * 30); }
      var bus = rides * p.busFare * 12;
      add({
        id: 'bus', group: 'transit', amount: bus, amountLabel: won(bus) + ' (연 추정)',
        name: '시내버스 무임 (' + r.name + ')', tag: '교통',
        why: r.busNote + ' 월 ' + rides + '회, 편도 ' + won(p.busFare) + ' 기준입니다.',
        apply: '주소지 읍·면·동 행정복지센터에서 전용 카드 발급',
        link: 'https://www.gov.kr/'
      });
    }

    if (over65 && p.ktxRound > 0) {
      var ktx = p.ktxRound * 2 * p.ktxFare * RATES.ktxRate;
      add({
        id: 'ktx', group: 'transit', amount: ktx, amountLabel: won(ktx) + ' (연 추정)',
        name: 'KTX·SRT 경로 할인 30%', tag: '교통',
        why: '만 65세 이상이면 평일(월~금, 공휴일 제외) 운임의 30%를 할인받습니다. 주말·공휴일은 할인되지 않고, 무궁화·누리로는 요일과 관계없이 30%입니다. 연 ' + p.ktxRound + '회 왕복, 편도 ' + won(p.ktxFare) + ' 기준입니다.',
        apply: '코레일+ 앱·역 창구에서 인원을 「경로」로 선택, 승차 시 신분증',
        link: 'https://www.korail.com/'
      });
    }

    if (over65) {
      add({
        id: 'palace', group: 'transit', amount: 0, amountLabel: '입장료 0원',
        name: '고궁·종묘·왕릉·국공립 박물관 무료', tag: '여가',
        why: '4대궁·종묘·조선왕릉, 국공립 박물관·미술관·공원 입장료가 무료입니다(창덕궁 후원만 5,000원, 특별전은 별도). 국공립 공연장의 자체 기획 공연도 50% 할인됩니다.',
        apply: '매표소에서 신분증 제시(별도 신청 없음)',
        link: 'https://www.gov.kr/'
      });
    }

    /* ---------- 의료·건강 ---------- */
    if (p.birthYear <= 1961) {
      add({
        id: 'flu', group: 'health', amount: RATES.fluShot, amountLabel: won(RATES.fluShot) + ' 상당',
        name: '인플루엔자 무료 예방접종', tag: '건강',
        why: '1961년 12월 31일 이전 출생자는 2026-2027절기 인플루엔자를 전국 위탁의료기관·보건소에서 무료로 맞습니다(2027년 4월 30일까지, 연령대별 시작일 다름). 코로나19 접종도 같은 기간 함께 받을 수 있습니다.',
        apply: '예방접종도우미에서 위탁의료기관 확인 후 신분증 지참 방문',
        link: 'https://nip.kdca.go.kr/'
      });
    }

    if (over66) {
      add({
        id: 'checkup', group: 'health', amount: 0, amountLabel: '본인부담 0원',
        name: '국가건강검진 (노인 검사 포함)', tag: '건강',
        why: '66세 이상은 인지기능장애 검사(2년마다), 노인신체기능검사(66·70·80세)를 함께 받습니다. 66세 여성은 골밀도 검사도 대상입니다. 일반건강검진은 본인부담이 없습니다.',
        apply: '건강보험공단 앱·고객센터(1577-1000)에서 대상 확인 후 검진기관 방문',
        link: 'https://www.nhis.or.kr/'
      });
    }

    if (over65) {
      add({
        id: 'dental', group: 'health', amount: 0, amountLabel: '본인부담 30%',
        name: '틀니·임플란트 건강보험', tag: '건강',
        why: '틀니는 7년에 1회, 임플란트는 평생 2개까지 급여가 적용되어 본인부담이 30%로 줄어듭니다(부분 무치악 기준, 2027년 1월부터 완전 무치악도 2개 급여 예정). 시술 전 치과에서 공단 등록이 필요합니다.',
        apply: '치과에서 대상자 등록 후 시술 (등록 없으면 급여 불가)',
        link: 'https://www.nhis.or.kr/'
      });
    }

    if (p.age >= 60) {
      add({
        id: 'dementiaCheck', group: 'health', amount: 0, amountLabel: '검사 무료',
        name: '치매안심센터 무료 검진', tag: '건강',
        why: '치매안심센터에서 선별검사는 무료이고, 인지저하로 판정되면 진단검사(최대 15만원)·감별검사(최대 8만~11만원)도 소득 기준 안에서 지원합니다.',
        apply: '주소지 치매안심센터 방문 (치매상담콜센터 1899-9988)',
        link: 'https://www.nhis.or.kr/'
      });
    }

    /* ---------- 돌봄·일자리 ---------- */
    if (p.age >= 65 && lowIncome) {
      add({
        id: 'job', group: 'care', amount: RATES.jobAllowance * 12, amountLabel: won(RATES.jobAllowance) + '/월',
        name: '노인일자리 (공익활동)', tag: '소득',
        why: '65세 이상 기초연금 수급자면 노인공익활동사업에 참여해 월 29만원(월 30시간)의 활동비를 받을 수 있습니다. 60세 이상은 공동체사업단·취업지원에 신청할 수 있습니다. 이 금액은 절약액이 아니라 활동 소득입니다.',
        apply: '주소지 시니어클럽·노인복지관·행정복지센터 또는 노인일자리여기(1544-3388)',
        link: 'https://www.seniorro.or.kr/'
      });
    }

    if (p.age >= 65 && lowIncome && (p.alone || p.dementia !== 'none')) {
      add({
        id: 'care', group: 'care', amount: 0, amountLabel: '서비스 제공',
        name: '노인맞춤돌봄서비스', tag: '돌봄',
        why: '기초생활수급·차상위·기초연금 수급자 중 독거·조손·고령부부 등 돌봄이 필요한 경우 안부확인, 말벗, 가사지원, 외출동행을 받습니다(중점돌봄군은 월 20~40시간).',
        apply: '읍·면·동 행정복지센터에 신청 (보건복지상담센터 129)',
        link: 'https://www.bokjiro.go.kr/'
      });
    }

    if (p.age >= 65 && p.alone) {
      add({
        id: 'emergency', group: 'care', amount: 0, amountLabel: '장비 무료 설치',
        name: '응급안전안심서비스', tag: '돌봄',
        why: '실제로 혼자 사는 65세 이상이면 소득과 관계없이 화재·활동감지기와 응급호출기를 무료로 설치합니다. 응급 버튼은 119와 연결됩니다.',
        apply: '읍·면·동 행정복지센터 또는 지역 응급안전안심서비스 수행기관 (1566-3232)',
        link: 'https://www.gov.kr/'
      });
    }

    /* ---------- 통신 ---------- */
    var tel = telecomDiscount(p);
    if (tel.monthly > 0) {
      add({
        id: 'telecom', group: 'transit', amount: tel.monthly * 12, amountLabel: won(tel.monthly) + '/월',
        name: '통신요금 감면 (' + tel.label + ')', tag: '생활비',
        why: '휴대폰 요금 ' + won(p.telecom) + ' 기준으로 월 ' + won(tel.monthly) + '이 감면됩니다. 다른 복지 감면과 중복되지 않으므로 가장 유리한 한 가지만 적용됩니다.',
        apply: 'ARS 1523, 통신사 대리점, 주민센터, 복지로 (기초연금 신청 때 함께 가능)',
        link: 'https://www.smartchoice.or.kr/smc/service/vulnerable.do'
      });
    }

    /* ---------- 지역 확인 항목 ---------- */
    if (r.extra) {
      add({
        id: 'local', group: 'check', amount: 0, amountLabel: '지자체별',
        name: r.name + ' 추가 혜택 확인', tag: '확인',
        why: r.extra,
        apply: '주소지 시·군·구청 복지·교통 담당 부서',
        link: 'https://www.gov.kr/'
      });
    }

    if (lowIncome) {
      add({
        id: 'housing', group: 'check', amount: 0, amountLabel: '소득·재산 심사',
        name: '주거급여·긴급복지', tag: '확인',
        why: '소득인정액이 기준 중위소득 48% 이하이면 임차료를 지원받고, 갑작스러운 위기에는 긴급복지 지원을 신청할 수 있습니다.',
        apply: '읍·면·동 행정복지센터 (복지로 온라인 신청 가능)',
        link: 'https://www.bokjiro.go.kr/'
      });
    }

    add({
      id: 'longterm', group: 'check', amount: 0, amountLabel: '별도 계산',
      name: '장기요양·기초연금 점검', tag: '확인',
      why: '거동이나 인지가 불편해지면 장기요양 등급 신청으로 재가·시설 서비스를 받을 수 있고, 만 65세 이상 소득 하위 70%는 기초연금 대상입니다. 금액은 별도 계산기에서 확인하세요.',
      apply: '국민건강보험공단(1577-1000), 국민연금공단(1355)',
      link: 'https://ydnhayla.github.io/longterm-care-lab/'
    });

    var savings = 0;
    var cash = 0;
    var income = 0;
    items.forEach(function (it) {
      if (it.id === 'job') { income += it.amount; return; }
      if (it.group === 'cash') { cash += it.amount; }
      if (['subway', 'bus', 'ktx', 'telecom', 'flu'].indexOf(it.id) >= 0) { savings += it.amount; }
    });

    var order = ['cash', 'transit', 'health', 'care', 'check'];
    items.sort(function (a, b) {
      var d = order.indexOf(a.group) - order.indexOf(b.group);
      return d !== 0 ? d : b.amount - a.amount;
    });

    return {
      profile: p,
      region: r,
      items: items,
      totals: {
        cash: Math.round(cash),
        savings: Math.round(savings),
        income: Math.round(income),
        sum: Math.round(cash + savings),
        count: items.filter(function (it) { return it.group !== 'check'; }).length
      },
      telecom: tel,
      todo: todoList(p, r, tel)
    };
  }

  /* ============================================================
     지금 할 일
     ============================================================ */
  function todoList(p, r, tel) {
    var list = [];
    if (p.age >= 60 && !p.pension && p.basic === 'none') {
      list.push({ title: '기초연금 대상인지 확인', body: '만 65세 이상, 소득 하위 70%면 기초연금을 받을 수 있습니다. 국민연금공단(1355)이나 주민센터에서 모의 계산을 해 보세요.', money: '월 최대 34만원대' });
    }
    if (tel.monthly > 0) {
      list.push({ title: '통신비 감면 신청 (1523)', body: '기초연금·수급 자격이 있으면 휴대폰 요금 감면을 받습니다. 기초연금 신청 때 함께 했는지 확인하고, 안 했으면 1523으로 전화하거나 주민센터에 가면 됩니다.', money: '월 ' + won(tel.monthly) });
    }
    if (r.metro && p.age >= r.metroAge) {
      list.push({ title: '지하철 우대 교통카드 만들기', body: '주민센터나 지정 은행에 신분증을 들고 가면 바로 발급됩니다. 카드 없이 1회용 우대권으로도 탈 수 있습니다.', money: '운임 0원' });
    }
    if (p.basic !== 'none') {
      list.push({ title: '문화누리카드 발급', body: '2026년분은 11월 30일까지 발급되고 12월 31일에 소멸합니다. 지난해 3만원 이상 썼다면 자동 충전되니 잔액부터 확인하세요.', money: '연 15만원' });
    }
    if (p.age >= 65 && (p.basic !== 'none' || p.pension)) {
      list.push({ title: '노인일자리 상담 (1544-3388)', body: '12월에 다음 해 참여자를 집중 모집하고 이후에는 수행기관별로 수시 접수합니다. 가까운 시니어클럽·노인복지관에 신청하세요.', money: '월 29만원' });
    }
    if (p.alone) {
      list.push({ title: '응급안전안심서비스 신청', body: '혼자 사는 65세 이상이면 소득과 관계없이 무료로 화재·활동감지기와 응급호출기를 설치해 줍니다.', money: '무료' });
    }
    if (p.dementia !== 'none') {
      list.push({ title: '치매안심센터 등록', body: '선별검사는 무료이고, 치매 치료약을 먹고 있으면 치매치료관리비(월 3만원)를 신청할 수 있습니다.', money: '월 3만원' });
    }
    if (p.age >= 65) {
      list.push({ title: '독감 접종 시기 챙기기', body: '1961년 이전 출생자는 2027년 4월 30일까지 무료입니다. 연령대별 시작일이 다르니 예방접종도우미에서 확인하세요.', money: '무료' });
    }
    return list;
  }

  /* ============================================================
     표·요약용
     ============================================================ */
  function groupLabel(g) {
    return ({ cash: '현금·바우처', transit: '교통·생활비', health: '의료·건강', care: '돌봄·일자리', check: '확인할 것' })[g] || g;
  }

  function summaryLine(res) {
    var t = res.totals;
    if (!t.count) { return '조건을 넣으면 받을 수 있는 혜택을 찾아 드립니다.'; }
    return '받을 수 있는 혜택 ' + t.count + '가지 · 연 ' + manwon(t.sum) + ' (현금·바우처 ' + manwon(t.cash) + ' + 절약 ' + manwon(t.savings) + ')';
  }

  return {
    ASOF: ASOF,
    YEAR: YEAR,
    RATES: RATES,
    REGIONS: REGIONS,
    BASIC: BASIC,
    num: num,
    clamp: clamp,
    comma: comma,
    won: won,
    manwon: manwon,
    normalize: normalize,
    telecomDiscount: telecomDiscount,
    build: build,
    todoList: todoList,
    groupLabel: groupLabel,
    summaryLine: summaryLine
  };
});
