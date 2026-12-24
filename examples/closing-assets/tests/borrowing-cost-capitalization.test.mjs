import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('borrowing-cost-capitalization'));

test('정상: 기본 예 (7~9월 중단)', () => {
  // 남은 자본화 월수 9,8,7,6,5,4,3,3,3,3,2,1. 가중 지출 600+400+700+450+291.7+500+100+75+125+275+150+50 = 3,716.7
  // 특정 연평균 3,000×9/12 = 2,250 → 일반 대상 1,466.7. 자본화율 (240+270)/10,000 = 5.10% → 74.8
  // 특정 150×9/12 = 112.5. 자본화 187.3, 총이자 660.0, 비용 472.7
  const s = page();
  assert.equal(s.text('capTot'), '187.3백만원');
  assert.match(s.text('flow'), /가중평균 지출 3,716\.7/);
  assert.match(s.text('flow'), /1,466\.7 × 5\.10%/);
  assert.match(s.text('resBody'), /특정차입금150\.0112\.537\.5일반차입금510\.074\.8435\.2합계660\.0187\.3472\.7/);
  assert.match(s.text('jeBody'), /건설중인자산187\.3미지급이자660\.0이자비용472\.7/);
});

test('경계: 첫 지출이 2월이면 1월 특정차입금 이자는 자본화하지 않는다', () => {
  // 한 달 늦추면 2월 시작, 활성 8개월. 특정 150×8/12 = 100.0
  // 가중 533.3+350+600+375+233.3+375+100+75+125+183.3+125 = 3,074.9 (12월 1,500×1/12)
  // 일반 (3,074.9 − 2,000) × 5.1% = 54.8 → 154.8
  const s = page();
  s.click('later');
  assert.equal(s.$('e0').value, '0');
  assert.equal(s.$('e11').value, '1,500');
  assert.equal(s.text('capTot'), '154.8백만원');
  assert.match(s.text('suspInfo'), /8개월 · 2월 첫 지출부터 시작 · 제외 4개월/);
});

test('경계: 지출이 없으면 0, 일반차입금은 실제 이자까지만', () => {
  const s = page();
  for (let i = 0; i < 12; i++) s.set('e' + i, '0');
  assert.equal(s.text('capTot'), '0.0백만원');
  s.set('e0', '1000000'); // 가중 750,000. 5.1%면 이자 510을 훌쩍 넘는다 → 510 + 112.5
  assert.equal(s.text('capTot'), '622.5백만원');
  assert.match(s.text('flow'), /한도 적용/);
});

test('경계: 1년 내내 중단이면 전액 비용', () => {
  const s = page();
  s.$('sFrom').value = 1; s.$('sFrom').dispatch('change');
  s.$('sTo').value = 12; s.$('sTo').dispatch('change');
  assert.equal(s.text('capTot'), '0.0백만원');
  assert.match(s.text('jeBody'), /이자비용660\.0/);
});

test('잘못된 입력은 결과를 비우고 이유를 적는다', () => {
  for (const [id, v] of [['e0', '1만2천'], ['e1', ''], ['e2', '-5'], ['la0', 'abc'], ['lr1', '150'], ['lr2', '']]) {
    const s = page();
    s.set(id, v);
    assert.notEqual(s.text('x' + id), '', id);
    assert.equal(s.text('capTot'), '—');
    assert.equal(s.$('stop').hidden, false);
    s.click('later');
    assert.equal(s.$(id).value, v); // 옮기기로 덮어쓰지 않는다
  }
});

test('소수 지출은 칸을 벗어나도 그대로 남고, 이름 속 태그는 글자로 남는다', () => {
  const s = page();
  s.set('e0', '800.55');
  s.$('e0').dispatch('blur');
  assert.equal(s.$('e0').value, '800.55');
  s.set('ln0', '<img src=x onerror=1>'); s.set('la0', '');
  assert.equal(s.document.querySelectorAll('img').length, 0);
});

test('안내: 중단으로 보지 않는 경우와 개시 요건을 화면에 적는다', () => {
  const t = page().document.body.textContent;
  assert.match(t, /필요한 일시적 지연이면 중단으로 보지 않으니\(문단 21\) 체크를 끄세요/);
  assert.match(t, /최초로 모두 충족한 날 시작합니다\(문단 17\)/);
});

test('경계: 중단 체크를 끄면 12개월 모두 자본화한다', () => {
  // 가중 800×12+600×11+1,200×10+900×9+700×8+1,500×7+400×6+300×5+500×4+1,100×3+900×2+600 = 64,000, ÷12 = 5,333.3
  // 월별 반올림 합 800+550+1,000+675+466.7+875+200+125+166.7+275+150+50 = 5,333.4. 일반 (5,333.4−3,000)×5.1% = 119.0
  // 특정 150.0 → 269.0
  const s = page();
  s.check('suspOn', false);
  assert.equal(s.text('capTot'), '269.0백만원');
});
