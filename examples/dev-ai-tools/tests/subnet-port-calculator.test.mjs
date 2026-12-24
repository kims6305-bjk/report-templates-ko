import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (ip) => { const p = open(curated('subnet-port-calculator')); if (ip) p.set('ip', ip); return p; };
const rows = (p) => Object.fromEntries(p.$('rows').querySelectorAll('.row').map((r) => [r.children[0].textContent, r.children[1].textContent]));

test('정상: 10.20.30.77/22', () => {
  const p = page();
  // 셋째 자리 30에서 아래 2비트를 지우면 28. 주소 2^10 = 1,024개, 호스트 1,022개
  const r = rows(p);
  assert.equal(r['네트워크'], '10.20.28.0'); assert.equal(r['브로드캐스트'], '10.20.31.255'); assert.equal(r['서브넷 마스크'], '255.255.252.0');
  assert.equal(p.text('hosts'), '1,022');
  assert.equal(p.text('pos'), '589번째 호스트');       // (30-28)×256 + 77
  assert.match(p.text('summary'), /호스트 254개, 합계 1,016개/); // /24 네 개
});
test('경계: /31, /32, /0', () => {
  assert.equal(page('192.168.0.6/31').text('hosts'), '2');
  assert.equal(page('192.168.0.6/32').text('hosts'), '1');
  assert.equal(page('255.255.255.255/0').text('hosts'), '4,294,967,294'); // 2^32 - 2
});
test('슬래시 두 개, 33, 256, 음수는 계산하지 않는다', () => {
  for (const s of ['10.20.30.77//24', '10.20.30.77/24/25', '10.20.30.77/33', '10.20.30.256/24', '-1.2.3.4/24', '10.20.30.77/-1']) {
    const p = page(s); assert.equal(p.text('hosts'), '–', s); assert.equal(p.$('err').hidden, false, s);
  }
});
test('192.0.0.170/32는 특수 주소, 표에 없는 대역은 단정하지 않는다', () => {
  assert.match(page('192.0.0.170/32').text('kind'), /NAT64\/DNS64/);
  assert.equal(page('8.8.8.8/32').text('kind'), '공인(특수 대역 표에 없음)');
  assert.equal(page('172.31.255.255/32').text('kind'), '사설'); // 172.16/12의 끝
  assert.notEqual(page('172.32.0.0/32').text('kind'), '사설');
});
test('경계: 시작 번호 칸은 보이는 행과 맞고, 범위 밖은 이유를 알린다', () => {
  const p = page('10.20.30.77/16'); p.set('split', '10');  // 1,024개
  const first = () => p.$('tb').children[0].children[0].textContent;
  p.set('goto', '300'); assert.equal(first(), '300');
  p.click('next'); assert.equal(first(), '556'); assert.equal(p.$('goto').value, '556'); // 300 + 256
  p.set('goto', '1025'); assert.equal(first(), '556'); assert.match(p.text('gerr'), /1부터 1,024 사이/);
  p.set('goto', '1024'); assert.equal(first(), '1,024'); assert.equal(p.$('gerr').hidden, true);
});
test('포트: 443, 범위 밖, 태그 입력', () => {
  const p = page(); assert.match(p.text('hit'), /HTTPS/);
  p.set('port', '65536'); assert.match(p.text('perr'), /65535/);
  p.set('port', '443'); p.set('memo', '<img src=x>'); p.click('msave');
  assert.equal(p.$('memos').querySelectorAll('img').length, 0); assert.match(p.text('memos'), /<img/);
});

// 2차: IANA 등록부 대조 결과
test('경계: NAT64/DNS64 탐색 주소는 170과 171 둘뿐', () => {
  assert.match(page('192.0.0.170/32').text('kind'), /NAT64\/DNS64/);
  assert.match(page('192.0.0.171/32').text('kind'), /NAT64\/DNS64/);
  assert.doesNotMatch(page('192.0.0.169/32').text('kind'), /NAT64/);
  assert.doesNotMatch(page('192.0.0.172/32').text('kind'), /NAT64/);
});
test('경계: 추가한 특수 대역 5개의 양 끝과 바로 밖', () => {
  // /24이므로 마지막 자리 0~255가 안, 셋째 자리가 하나 다르면 밖
  for (const [a, b] of [['192.0.0', '192.0.1'], ['192.88.99', '192.88.100'], ['192.31.196', '192.31.197'], ['192.52.193', '192.52.194'], ['192.175.48', '192.175.49']]) {
    assert.match(page(a + '.0/32').text('kind'), /^특수 용도/, a); assert.match(page(a + '.255/32').text('kind'), /^특수 용도/, a);
    assert.match(page(b + '.0/32').text('kind'), /^공인/, b);
  }
});
test('범위 안에 특수 대역이 있으면 알린다', () => {
  // 8.0.0.0/5는 첫 자리 8~15라 10.0.0.0/8을 품는다. 8.0.0.0/7은 8~9라 품지 않는다
  assert.match(page('8.8.8.8/5').text('why'), /사설 대역 10\.0\.0\.0\/8/);
  assert.equal(page('8.8.8.8/7').text('why'), '');
});
test('/31은 점대점 링크 기준, 포트 이름은 확인하지 못한 가정', () => {
  assert.match(page('192.168.0.6/31').text('why'), /점대점 링크 기준/);
  const p = page(); assert.match(p.text('hit'), /대조하지 못한 가정/);
  p.set('port', '50000'); assert.doesNotMatch(p.text('hit'), /가정/); // 이름이 없는 포트
});
