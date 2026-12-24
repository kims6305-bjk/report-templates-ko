# 보고 화면 템플릿 모음

엑셀 표를 붙여넣거나, 쓰고 있는 AI에게 워드·PDF·정리 안 된 엑셀을 맡겨 만드는 단일 HTML 보고 화면 모음입니다. 공용 템플릿 5개와 완성 예시 32개가 있습니다. 설치와 인터넷 연결이 필요 없습니다.

`index.html`을 열면 화면을 보고 고를 수 있습니다.

![기간별 추이 템플릿](previews/template-trend.jpg)

## 공용 템플릿

- [기간별 추이](templates/dist/trend.html): 항목별 금액이나 수량이 기간마다 어떻게 바뀌는지 볼 때
- [사업장·회사 비교](templates/dist/compare.html): 여러 대상을 같은 지표로 나란히 볼 때
- [수입·지출·잔액 흐름](templates/dist/cashflow.html): 들어온 돈과 나간 돈, 남은 돈을 기간별로 볼 때
- [계획 대비 실적](templates/dist/plan-actual.html): 예산과 실적의 차이, 유리·불리를 볼 때
- [체크리스트·진행 현황](templates/dist/checklist.html): 담당자별 진행 상황과 지난 기한을 볼 때

## 자료를 넣는 세 가지 방법

1. **정돈된 엑셀 표가 있으면** 복사해서 붙여넣고 "내용 확인"을 누릅니다. AI가 필요 없습니다.
2. **워드, PDF, 정리 안 된 엑셀, 말로 된 설명이면** 템플릿의 "지시문 복사"를 눌러 ChatGPT, Claude, Gemini 같은 AI에 자료와 함께 넣습니다. 받은 답을 통째로 붙여넣으면 됩니다.
3. **Claude Code나 Codex 같은 에이전트를 쓰면** 이 레포를 열고 "이 PDF로 추이 화면 만들어줘"라고 합니다. 방법은 [skills/report-from-source/SKILL.md](skills/report-from-source/SKILL.md)에 있습니다.

AI는 숫자를 찾아 옮기기만 합니다. 합계, 증감률, 단위 환산은 템플릿의 코드가 하고, 적용하기 전에 아래를 보여 줍니다.

- 몇 행 몇 열로 읽었는지, 빈칸이 어디인지
- 자료에 적힌 합계와 표를 다시 더한 값이 같은지
- 앞 기간이나 다른 값과 자릿수가 크게 다른 숫자
- 숫자마다 자료의 어디에서 왔는지

이 레포는 자료를 어디로도 보내지 않습니다. 2번과 3번에서는 사용하는 AI 회사로 자료가 갑니다. 회사 자료라면 올려도 되는지 먼저 확인하세요.

자세한 설명은 [templates/USAGE.md](templates/USAGE.md)에 있습니다.

## 완성 예시

### 개발·AI 도구
- [AI 프롬프트 비용·토큰 예산 계산기](examples/finance-ops/curated/ai-token-budget-calculator.html): 가상 모델 3개의 토큰 단가로 월 비용과 예산 소진일을 비교하고 예산 안에서 쓸 수 있는 호출 수를 역산합니다.
- [업무 자동화 ROI·회수기간 계산기](examples/finance-ops/curated/automation-roi-calculator.html): 업무 시간, 인건비, 재작업비, 구축비를 문장 속 빈칸에 넣으면 회수기간과 3년 누적 효과를 계산합니다.

### 결산·회계
- [사채 유효이자율 상각표](examples/accounting/curated/bond-effective-interest.html): 발행금액과 표시이자율로 유효이자율을 구하고 회차별 이자비용·상각액·장부금액을 보여 준다. (법령·기준 값 포함)
- [재고자산 순실현가능가치(NRV) 평가 계산기](examples/accounting/curated/inventory-nrv.html): 품목별 원가와 순실현가능가치를 견주어 평가손실·환입·충당금과 결산 분개를 계산한다. (법령·기준 값 포함)
- [진행률 수익인식 계산기](examples/accounting/curated/revenue-percentage-of-completion.html): 원가 투입 비율로 진행률을 구해 당기 수익, 계약자산·부채, 손실충당부채를 계산한다. (법령·기준 값 포함)
- [제조원가 배부·손익분기점 계산기](examples/accounting/curated/cost-allocation-breakeven.html): 제조간접비 배부 기준을 바꾸면 제품별 단위원가와 손익분기 판매량이 어떻게 달라지는지 비교한다.
- [감가상각 방법 비교 (정액·정률·연수합계)](examples/accounting/curated/depreciation-method-comparison.html): 같은 자산을 정액법·정률법·연수합계법으로 상각할 때 연도별 상각비와 장부금액을 비교한다. (법령·기준 값 포함)
- [리스 사용권자산·리스부채 상각표](examples/accounting/curated/lease-amortization-schedule.html): 월 리스료·기간·할인율로 리스부채와 사용권자산의 월별 상각표와 연도별 분개를 만든다. (법령·기준 값 포함)
- [퇴직급여·확정급여채무 민감도 미리보기](examples/tax-payroll/curated/defined-benefit-sensitivity.html): 할인율과 임금상승률을 함께 움직여 확정급여채무가 얼마나 변하는지 히트맵으로 보여 준다.
- [월결산 체크리스트 대시보드](examples/finance-ops/curated/month-end-close-checklist.html): 결산 항목 14건의 진행률과 지연을 보고 마감까지 하루 몇 건씩 끝내야 하는지 영업일로 계산합니다. (법령·기준 값 포함)
- [전표 이상징후 룰 체크](examples/finance-ops/curated/journal-entry-anomaly-check.html): 전표를 붙여넣으면 중복 금액, 주말·심야 입력, 승인한도 초과, 적요 누락을 찾아 사유와 함께 보여줍니다.

### 경제·산업 통계
- [온실가스 배출·탄소가격 대시보드](examples/dashboards/curated/carbon-cost-calculator.html): 배출량·무상할당량·가격을 넣어 배출권 매입 비용을 어림하고 부문별 배출과 가격 추이를 함께 본다. (법령·기준 값 포함)
- [건강보험·장기요양 재정 대시보드](examples/dashboards/curated/health-insurance-reserve-forecast.html): 수입·지출 증가율 가정으로 적립금이 언제 바닥나는지 연도별로 계산한다. (법령·기준 값 포함)
- [전력 수급·신재생 발전 비중](examples/dashboards/curated/power-mix-reserve-margin.html): 전원별 발전량과 최대전력·공급능력을 고쳐 가며 신재생 비중과 공급예비율을 본다.
- [관광·외래객 동향 대시보드](examples/dashboards/curated/tourism-receipts-breakdown.html): 관광수입 증감을 인원 몫과 1인당 지출 몫으로 나누고 국적별 비중을 본다.
- [반도체·디스플레이 수출 동향](examples/dashboards/curated/semiconductor-export-trend.html): 다섯 품목의 월별 수출액과 24개월 증감 칸, 수출국 비중을 기준 월별로 본다.
- [지역별 인구·사업체·고용 대시보드](examples/dashboards/curated/regional-population-jobs-compare.html): 시도를 골라 인구·사업체·취업자 합계와 사업체 1곳당 인구를 비교한다.

### 공시·내부통제
- [재고실사 차이·평가손실 미리보기](examples/accounting/curated/inventory-count-variance.html): 장부와 실사 수량의 차이를 원인별로 나누고 평가손실 후보와 조정 후 재고를 추정한다. (법령·기준 값 포함)
- [직무분리(SoD) 권한 충돌 점검기](examples/finance-ops/curated/segregation-of-duties-check.html): 담당자별 권한표에서 함께 가지면 안 되는 조합을 찾고 충돌을 없애는 최소 회수안을 보여줍니다.
- [가상 회사 분기 실적 비교](examples/dashboards/curated/quarterly-earnings-compare.html): 가상 회사 일곱 곳 가운데 다섯 곳까지 골라 분기 매출·이익·부채비율을 전년 같은 분기와 견준다. (법령·기준 값 포함)

### 급여·인사
- [육아휴직 급여·육아기 근로시간 단축 급여 계산기](examples/tax-payroll/curated/parental-leave-benefit.html): 육아휴직 급여의 월별 흐름과 근로시간 단축 급여를 통상임금 하나로 비교한다. (법령·기준 값 포함)
- [야간·휴일근로 수당 월별 정산 미리보기](examples/tax-payroll/curated/night-holiday-premium.html): 근무 시각을 넣으면 연장·야간·휴일 가산수당을 일자별과 그룹별로 정산한다. (법령·기준 값 포함)
- [연차 발생·소멸 및 연차수당 계산기](examples/tax-payroll/curated/annual-leave-balance.html): 입사일 기준과 회계연도 기준의 연차 잔여일과 소멸일을 나란히 비교한다. (법령·기준 값 포함)

### 세무·신고
- [법인세 중간예납 미리보기 계산기](examples/tax-payroll/curated/corporate-tax-interim.html): 직전연도 기준과 가결산 중 어느 쪽 중간예납세액이 적은지 비교하고 분납 일정을 낸다. (법령·기준 값 포함)
- [지방세 정기분 납부 일정·가산세 미리보기](examples/tax-payroll/curated/local-tax-schedule.html): 사업장별 지방세 고지의 납부기한과 늦게 낼 때 붙는 가산세를 한 표로 관리한다. (법령·기준 값 포함)
- [원천세 기한 장부 — 신고·납부 기한과 가산세 미리보기](examples/tax-payroll/curated/withholding-tax-deadline.html): 지급월과 소득 종류로 원천세 신고·납부와 지급명세서 기한, 지연 가산세를 보여 준다. (법령·기준 값 포함)
- [국세 세수·재정수지](examples/dashboards/curated/national-tax-budget-progress.html): 세목별 세수를 전년과 견주고 예산 대비 진도율과 남은 달의 필요액을 계산한다.

### 자금·채권
- [외화채권·채무 기말 환산 손익 계산기](examples/accounting/curated/fx-year-end-translation.html): 외화 채권·채무를 기말환율로 환산해 실현·미실현 손익과 결산 분개를 만든다. (법령·기준 값 포함)
- [부가가치세 대손세액공제 회수·변제 시뮬레이터](examples/tax-payroll/curated/bad-debt-vat-credit.html): 못 받은 채권의 부가세 공제와 나중에 회수했을 때의 재납부를 신고기간별로 보여 준다. (법령·기준 값 포함)
- [13주 현금흐름 자금계획표](examples/finance-ops/curated/cash-forecast-13-week.html): 주차별 입출금을 넣으면 13주 기말잔액과 최저 주차, 필요한 조달액을 계산하고 입금 지연과 지출 증가를 시험합니다. (법령·기준 값 포함)
- [차입약정 재무비율 여유액 점검](examples/finance-ops/curated/debt-covenant-headroom.html): 약정 4건의 재무비율을 판정하고 위반 없이 더 빌릴 수 있는 금액과 EBITDA가 버티는 폭을 역산합니다.
- [선물환 헤지 손익 시뮬레이터](examples/finance-ops/curated/fx-forward-hedge-simulator.html): 외화채권·채무를 선물환으로 헤지했을 때와 하지 않았을 때의 만기 결제액과 환차손익을 비교합니다.

## 쓰기 전에

- 화면의 이름과 숫자는 모두 가상입니다. 실제 통계나 실적이 아닙니다.
- 세율, 한도, 기한은 2026-12-24에 공개 원문과 대조했습니다. 결과와 출처는 각 폴더의 `manifest.json`에 있습니다. 확인하지 못한 값은 "미확인"으로 적었습니다.
- 계산은 테스트로 확인했지만 세무·회계 자문이 아닙니다. 신고나 결산에 쓰기 전에 직접 검산하세요.

## 검사

Node.js 22 이상이 필요합니다.

```sh
node test-all.mjs
```

## AI 시험 결과

함정을 넣은 가상 자료 6개(워드, PDF, 병합된 엑셀, 회의록, 단위가 섞인 글, 말로 한 설명)로 2026-12-24에 시험했습니다. 정답표의 칸이 모두 맞아야 성공으로 셌습니다.

- 지시문만 쓴 경우: Claude Haiku 17/18, Sonnet 18/18, Opus 18/18. 실패 1건은 "90쯤"이라고 적은 칸을 템플릿이 못 읽고 멈춘 것입니다.
- 스킬을 쓴 에이전트: Sonnet 6/6, Opus 6/6.

지시문을 이 자료들의 실패를 보고 다듬었으므로 다른 자료에서는 결과가 낮을 수 있습니다. 파일이 아니라 뽑아낸 글자를 넣어 시험했고, ChatGPT와 Gemini, 스캔한 문서는 아직 시험하지 않았습니다.

## 만든 방법

Claude로 만든 화면 285개를 버전·중복으로 묶고, 그중 59개를 검토해 32개를 골라 결함을 고쳤습니다. 공용 템플릿은 새로 만들었습니다.

## 라이선스

[MIT](LICENSE)
