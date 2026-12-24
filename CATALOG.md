# 완성 예시 222개

그림을 보고 고르려면 `index.html`을 여세요. 이름과 숫자는 모두 가상입니다. "법령"이 붙은 화면은 세율이나 기한 같은 값이 들어 있으니 쓰기 전에 원문을 확인하세요.

- 결산·회계: 33개
- 세무·신고: 14개
- 급여·인사: 13개
- 자금·채권: 22개
- 공시·내부통제: 12개
- 업무 도구: 13개
- 개발·AI 도구: 13개
- 경제·산업 통계: 102개

## 결산·회계

- [감가상각 방법 비교 (정액·정률·연수합계)](examples/accounting/curated/depreciation-method-comparison.html) (법령): 같은 자산을 정액법·정률법·연수합계법으로 상각할 때 연도별 상각비와 장부금액을 비교한다.
- [감가상각·고정자산 처분손익 시뮬레이터](examples/closing-assets/curated/depreciation-disposal-gain.html) (법령): 취득일, 취득가액, 내용연수, 처분일과 처분가액을 넣으면 정액법·정률법 상각표와 처분손익이 나온다.
- [계정과목 매핑 변경 영향](examples/disclosure-governance/curated/account-remapping-impact.html) (법령): 계정별 금액과 이전·이후 표시과목을 고르면 이동 금액과 표시과목별 전후 합계가 나온다.
- [고정자산 감가상각 스케줄](examples/closing-assets/curated/fixed-asset-depreciation-ledger.html) (법령): 여러 자산의 취득원가, 내용연수, 결산월을 넣으면 정액·정률·연수합계법 비교와 연도별 상각표, 전체 합계가 나온다.
- [공정별 수율·불량원가 추적 보드](examples/cost-production/curated/process-yield-loss.html): 공정별 투입수량, 양품수량, 단위원가를 넣으면 공정별 수율과 불량원가, 목표 수율 달성 때 줄어드는 금액이 나온다.
- [대손충당금·기대신용손실 간이 계산기](examples/closing-judgment/curated/ecl-aging-allowance.html): 연령 구간별 채권액과 손실률, 전기말 충당금을 넣으면 구간별 충당금, 손실률 민감도, 전기 대비 증감이 나온다.
- [리스 사용권자산·리스부채 상각표](examples/accounting/curated/lease-amortization-schedule.html) (법령): 월 리스료·기간·할인율로 리스부채와 사용권자산의 월별 상각표와 연도별 분개를 만든다.
- [리스부채·사용권자산 연차별 배분](examples/closing-assets/curated/lease-liability-yearly-split.html) (법령): 월 리스료, 기간, 할인율, 지급 시점을 넣으면 최초 리스부채와 사용권자산, 연차별 이자·원금·감가상각 표가 나온다.
- [무형자산 사용가치 DCF 간이 계산기](examples/closing-assets/curated/value-in-use-dcf.html) (법령): 5년 현금흐름, 할인율, 영구성장률, 장부금액을 넣으면 사용가치와 사용가치 기준 손상차손, 민감도 표가 나온다.
- [법인카드 증빙 누락 1차 점검](examples/vat-invoice/curated/card-receipt-checklist.html) (법령): 카드 내역을 붙여넣으면 증빙 누락·확인 필요 건과 계정과목 후보, 누락 금액이 나온다.
- [비현금 거래 현금흐름 제외 항목 체크](examples/closing-judgment/curated/noncash-transactions-disclosure.html) (법령): 투자·재무 거래의 금액과 오간 현금을 넣으면 현금흐름표에서 제외할 금액과 주석 문장 초안이 나온다.
- [사채 유효이자율 상각표](examples/accounting/curated/bond-effective-interest.html) (법령): 발행금액과 표시이자율로 유효이자율을 구하고 회차별 이자비용·상각액·장부금액을 보여 준다.
- [연결 내부거래 제거 미리보기](examples/closing-judgment/curated/intercompany-elimination-preview.html) (법령): 지분율, 자회사 순이익, 단순합산 잔액, 내부거래를 넣으면 제거 분개, 연결 후 잔액, 비지배지분순이익이 나온다.
- [연결 패키지 제출 추적](examples/closing-judgment/curated/consolidation-package-tracker.html) (법령): 기준일, 자회사별 마감일·상태·제출일·자료 회신을 넣으면 제출률, 마감 경과, 늦은 회신이 나온다.
- [외주·내재화 의사결정 비용 비교기](examples/cost-production/curated/make-or-buy-breakeven.html): 월 물량, 외주 단가, 내부 고정비·변동비를 넣으면 두 방식의 총비용과 비용이 뒤집히는 물량이 나온다.
- [외화 자산·부채 환산손익 시뮬레이터](examples/treasury-fx/curated/fx-monetary-translation-simulator.html) (법령): 통화별 외화 자산·부채, 장부환율, 시나리오 환율을 넣으면 환산손익, ±5% 민감도, 결산 분개가 나온다.
- [월결산 체크리스트 대시보드](examples/finance-ops/curated/month-end-close-checklist.html) (법령): 결산 항목 14건의 진행률과 지연을 보고 마감까지 하루 몇 건씩 끝내야 하는지 영업일로 계산합니다.
- [유동·비유동 분류 판단 체크 (K-IFRS 1001)](examples/closing-judgment/curated/current-noncurrent-classification.html) (법령): 결산일, 영업주기, 항목별 만기·약정·유예를 답하면 유동·비유동 판정, 유동비율, 공시 메모가 나온다.
- [유형자산 재평가모형 시뮬레이터](examples/closing-assets/curated/revaluation-model-simulator.html) (법령): 자산별 장부금액, 공정가치, 기존 잉여금과 과거 손실을 넣으면 당기손익·기타포괄손익 배분과 재평가 후 상각표가 나온다.
- [이연법인세 일시적차이 계산기](examples/income-corporate-tax/curated/deferred-tax-temporary-differences.html) (법령): 자산·부채 항목별 장부금액과 세무기준액, 세율을 넣으면 가산·차감 일시적차이와 이연법인세자산·부채, 순액이 나온다.
- [자본변동표 대사·기타포괄손익 누계 추적](examples/closing-judgment/curated/equity-rollforward-oci.html) (법령): 자본 항목별 기초, 변동 내역, 재무상태표 기말을 넣으면 항목별 차이와 기타포괄손익 누계가 나온다.
- [자산손상 징후 검토표](examples/closing-assets/curated/impairment-indicator-review.html) (법령): 자산군별로 손상 징후를 체크하고 유형을 고르면 회수가능액 추정 필요 여부, 검토 순위, 근거 문장이 나온다.
- [재고 회전일수·안전재고 계산기](examples/cost-production/curated/inventory-turnover-safety-stock.html): 품목별 매출원가, 평균재고, 수요, 리드타임, 현재고를 넣으면 회전일수, 안전재고, 재주문점과 재주문할 품목이 나온다.
- [재고자산 순실현가능가치(NRV) 평가 계산기](examples/accounting/curated/inventory-nrv.html) (법령): 품목별 원가와 순실현가능가치를 견주어 평가손실·환입·충당금과 결산 분개를 계산한다.
- [전표 이상징후 룰 체크](examples/finance-ops/curated/journal-entry-anomaly-check.html): 전표를 붙여넣으면 중복 금액, 주말·심야 입력, 승인한도 초과, 적요 누락을 찾아 사유와 함께 보여줍니다.
- [제조원가 배부·손익분기점 계산기](examples/accounting/curated/cost-allocation-breakeven.html): 제조간접비 배부 기준을 바꾸면 제품별 단위원가와 손익분기 판매량이 어떻게 달라지는지 비교한다.
- [주식보상비용·희석 EPS 시뮬레이터](examples/payroll-benefits/curated/stock-option-expense-diluted-eps.html) (법령): 주식선택권 부여 조건, 평균주가, 순이익과 중단영업손익을 넣으면 연도별 보상비용과 기본·희석 EPS가 나온다.
- [진행률 수익인식 계산기](examples/accounting/curated/revenue-percentage-of-completion.html) (법령): 원가 투입 비율로 진행률을 구해 당기 수익, 계약자산·부채, 손실충당부채를 계산한다.
- [차입원가 자본화 계산기](examples/closing-assets/curated/borrowing-cost-capitalization.html) (법령): 월별 공사 지출, 차입금, 중단 기간을 넣으면 자본화할 차입원가와 당기비용, 분개 예시가 나온다.
- [충당부채·우발부채 인식 판단 체크 (K-IFRS 1037)](examples/closing-judgment/curated/provision-contingency-check.html) (법령): 의무, 과거사건, 유출 가능성, 추정 금액을 답하면 충당부채 인식·주석공시·무조치 판정과 근거 문장이 나온다.
- [퇴직급여·확정급여채무 민감도 미리보기](examples/tax-payroll/curated/defined-benefit-sensitivity.html): 할인율과 임금상승률을 함께 움직여 확정급여채무가 얼마나 변하는지 히트맵으로 보여 준다.
- [현금및현금성자산 범위·제한예금 분류 체크](examples/closing-judgment/curated/cash-equivalents-restricted-deposits.html) (법령): 예금·단기상품의 취득일, 만기, 제한 조건을 답하면 분류별 합계와 판정 근거 메모가 나온다.
- [활동기준원가(ABC) 배부 시뮬레이터](examples/cost-production/curated/activity-based-costing.html): 활동별 원가와 제품별 동인 소비량, 직접노동시간을 넣으면 ABC와 전통 방식의 제품별 배부액과 단위당 간접비 차이가 나온다.

## 세무·신고

- [간이과세·일반과세 부가가치세 비교](examples/vat-invoice/curated/simple-vs-general-vat.html) (법령): 업종·연매출·매입액·세금계산서 수취 비율을 넣으면 두 과세유형의 납부세액과 유리한 쪽이 바뀌는 지점이 나온다.
- [공급가액·합계금액 부가세 계산기](examples/vat-invoice/curated/vat-supply-price-calculator.html) (법령): 공급가액이나 합계금액 하나를 넣으면 나머지 금액과 세액이 나오고, 여러 건을 기록해 합계와 CSV로 받는다.
- [국세 세수·재정수지](examples/dashboards/curated/national-tax-budget-progress.html): 세목별 세수를 전년과 견주고 예산 대비 진도율과 남은 달의 필요액을 계산한다.
- [매입세액 공제 1차 점검과 부가세 예상](examples/vat-invoice/curated/input-vat-deduction-check.html) (법령): 매입 건의 날짜·용도·증빙·공급가액과 매출을 넣으면 건별 공제 여부 추정과 예상 납부(환급)세액, 신고 마감이 나온다.
- [법인세 중간예납 미리보기 계산기](examples/tax-payroll/curated/corporate-tax-interim.html) (법령): 직전연도 기준과 가결산 중 어느 쪽 중간예납세액이 적은지 비교하고 분납 일정을 낸다.
- [부가가치세 신고 일정 역산 플래너](examples/vat-invoice/curated/vat-filing-schedule.html) (법령): 과세 유형·신고 구분·연도·기수와 오늘 날짜를 넣으면 법정기한과 준비 단계별 마감일, 남은 일수가 나온다.
- [사업소득 원천징수·지방소득세 정산 미리보기](examples/income-corporate-tax/curated/freelancer-withholding-settlement.html) (법령): 지급일·받는 분·지급액을 건별로 넣으면 원천징수세액과 실지급액, 월별 합계, 종합소득세 환급·추가납부 방향이 나온다.
- [상속·증여세 공제 미리보기 계산기](examples/income-corporate-tax/curated/inheritance-gift-deduction-preview.html) (법령): 재산·채무·가족 구성 또는 증여액과 관계를 넣으면 공제 항목별 금액, 과세표준, 구간별 세액과 예상 납부세액이 나온다.
- [세금계산서 발급기한·지연발급 가산세 계산](examples/vat-invoice/curated/tax-invoice-issue-deadline.html) (법령): 거래별 공급일·공급가액·발행일과 기준일을 넣으면 발급기한, 지연·미발급 판정, 건별 가산세와 합계가 나온다.
- [연말정산 공제 미리보기 · 2026년 귀속](examples/income-corporate-tax/curated/year-end-tax-deduction-preview.html) (법령): 총급여, 가족 수, 기납부세액, 카드·의료비·기부금·연금저축을 넣으면 예상 환급액과 항목별 공제, 연말까지 할 일이 나온다.
- [원천세 기한 장부 — 신고·납부 기한과 가산세 미리보기](examples/tax-payroll/curated/withholding-tax-deadline.html) (법령): 지급월과 소득 종류로 원천세 신고·납부와 지급명세서 기한, 지연 가산세를 보여 준다.
- [원천세 반기납부 대상 여부와 납부일](examples/income-corporate-tax/curated/semiannual-withholding-eligibility.html) (법령): 직전연도 월말 인원 12개와 업종, 월평균 원천세를 넣으면 반기납부 신청 요건 충족 여부와 납부일, 매월 납부와의 차이가 나온다.
- [접대비·기부금 손금한도 미리보기](examples/income-corporate-tax/curated/entertainment-donation-limit.html) (법령): 기업 구분, 사업연도 월수, 수입금액, 접대비, 소득금액, 기부금을 넣으면 손금한도와 한도초과액이 계산 근거와 함께 나온다.
- [지방세 정기분 납부 일정·가산세 미리보기](examples/tax-payroll/curated/local-tax-schedule.html) (법령): 사업장별 지방세 고지의 납부기한과 늦게 낼 때 붙는 가산세를 한 표로 관리한다.

## 급여·인사

- [4대보험 사업장 부담금 계산기](examples/payroll-benefits/curated/employer-social-insurance-cost.html) (법령): 직원 수, 보수, 업종을 넣으면 4대보험 사업주 부담과 근로자 공제, 보수 인상 시 늘어나는 금액이 나온다.
- [간이지급명세서 제출 대상·기한 체크](examples/vat-invoice/curated/simplified-payment-statement-deadline.html) (법령): 지급 건의 유형과 지급월, 기준일을 넣으면 낼 지급명세서와 기한, 미제출·경과 건수가 나온다.
- [급여 실수령액·원천징수 미리보기](examples/income-corporate-tax/curated/monthly-net-pay-preview.html) (법령): 월 급여, 상여, 비과세액, 가족·자녀 수를 넣으면 4대보험·소득세 추정 공제와 실수령액, 인상률별 비교가 나온다.
- [복지포인트 배분·소멸 관리 시뮬레이터](examples/payroll-benefits/curated/welfare-points-expiry-planner.html): 1인 지급액, 기준월, 월별 사용액을 넣으면 연말 소멸 예정 포인트와 부서별 권장 사용액이 나온다.
- [사내대출·학자금 지원 한도 계산기](examples/payroll-benefits/curated/employee-loan-tuition-limit.html) (법령): 근속, 월급여, 신청액과 사내 규정을 넣으면 대출·학자금 한도와 기간별 월 상환액, 급여 대비 비율이 나온다.
- [성과급 지급방식별 세후 수령액 비교](examples/income-corporate-tax/curated/bonus-lump-vs-split-net-pay.html) (법령): 성과급 총액, 월급여, 분할 횟수를 넣으면 일시금과 분할 지급의 월별 공제·세후 금액과 연간 차이가 나온다.
- [야간·휴일근로 수당 월별 정산 미리보기](examples/tax-payroll/curated/night-holiday-premium.html) (법령): 근무 시각을 넣으면 연장·야간·휴일 가산수당을 일자별과 그룹별로 정산한다.
- [연차 발생·소멸 및 연차수당 계산기](examples/tax-payroll/curated/annual-leave-balance.html) (법령): 입사일 기준과 회계연도 기준의 연차 잔여일과 소멸일을 나란히 비교한다.
- [육아휴직 급여·육아기 근로시간 단축 급여 계산기](examples/tax-payroll/curated/parental-leave-benefit.html) (법령): 육아휴직 급여의 월별 흐름과 근로시간 단축 급여를 통상임금 하나로 비교한다.
- [임금·근로시간 동향: 인건비 계획 기준표](examples/labor-market/curated/wage-hours-by-industry.html): 업종별 근로자 수·임금·근로시간과 지난 연도 값을 넣으면 가중평균 임금, 상승률, 시간당 환산 임금과 업종 순위가 나온다.
- [최저임금 산입범위·월 환산액 점검 계산기](examples/payroll-benefits/curated/minimum-wage-inclusion-check.html) (법령): 급여 항목과 주 소정근로시간을 넣으면 최저임금 산입 합계와 월 환산액의 차이가 나온다.
- [통상임금 산입 체크 · 시급 환산](examples/payroll-benefits/curated/ordinary-wage-inclusion-check.html) (법령): 임금 항목별 금액과 요건을 체크하면 통상임금 산입 후보 합계, 통상시급, 가산 단가가 나온다.
- [퇴직연금 DC 부담금 납입 점검부](examples/payroll-benefits/curated/dc-pension-contribution-check.html) (법령): 월별 급여 총액과 납입액을 넣으면 DC 기준 부담금, 미납 구간, 납입률이 나온다.

## 자금·채권

- [13주 현금흐름 자금계획표](examples/finance-ops/curated/cash-forecast-13-week.html) (법령): 주차별 입출금을 넣으면 13주 기말잔액과 최저 주차, 필요한 조달액을 계산하고 입금 지연과 지출 증가를 시험합니다.
- [공급망 금융(SCF) 지급연장 비용 시뮬레이터](examples/receivables-payables/curated/supply-chain-finance-terms.html) (법령): 연 매입액, 지급 연장·조기 지급 조건, 금리를 넣으면 자사 순효과와 손익분기 일수, 협력사 규모별 부담이 나온다.
- [기업 자금조달 여건: 회사채·CP 금리와 기업대출](examples/banking-credit/curated/corporate-funding-spread.html): 월말 국고채·회사채·CP 금리와 기업대출 잔액을 넣으면 스프레드 추이와 대출 증감, CSV가 나온다.
- [매출채권 신용한도 초과 점검](examples/receivables-payables/curated/credit-limit-breach-alert.html): 거래처별 신용한도, 현재 잔액, 신규 주문을 넣으면 한도 초과·근접 거래처와 초과액, 필요한 한도 증가분이 나온다.
- [매출채권 팩토링 비용·소구권 조건표](examples/receivables-payables/curated/factoring-recourse-check.html) (법령): 팩토링 금액, 요율, 기간과 위험 이전 조건을 넣으면 실효 연율, 단기차입 대비 비용, 매각·차입 처리 방향의 추정과 부채비율 변화가 나온다.
- [배당·자사주 소각 효과 시뮬레이터](examples/treasury-fx/curated/dividend-buyback-cancellation-effect.html): 순이익·주식수·주가·현금과 배당총액·소각 주식수를 넣으면 배당만, 소각만, 병행할 때의 EPS·주당배당금·PER·환원율·잔여 현금을 비교한다.
- [부가가치세 대손세액공제 회수·변제 시뮬레이터](examples/tax-payroll/curated/bad-debt-vat-credit.html) (법령): 못 받은 채권의 부가세 공제와 나중에 회수했을 때의 재납부를 신고기간별로 보여 준다.
- [부실채권 회수 시나리오·현재가치 계산기](examples/receivables-payables/curated/npl-recovery-scenarios.html): 채권 잔액, 할인율, 시나리오별 회수율·시점·비용률을 넣으면 순회수액과 현재가치 순위, 할인율 민감도가 나온다.
- [선물환 헤지 손익 시뮬레이터](examples/finance-ops/curated/fx-forward-hedge-simulator.html): 외화채권·채무를 선물환으로 헤지했을 때와 하지 않았을 때의 만기 결제액과 환차손익을 비교합니다.
- [신용카드 매출 정산일·수수료 현금흐름 계산기](examples/receivables-payables/curated/card-sales-settlement-calendar.html) (법령): 매출일별 카드 매출, 정산 주기, 수수료율을 넣으면 휴일을 반영한 입금일과 입금액, 기준일의 미입금 잔액이 나온다.
- [어음·전자채권 할인 계산](examples/receivables-payables/curated/note-discount-proceeds.html) (법령): 어음이나 전자채권의 액면, 할인일, 만기일, 할인율, 수수료를 넣으면 할인료, 실수령액, 연환산 실효비용과 만기 구간별 비교가 나온다.
- [예금 만기 래더 · 유동성 커버리지](examples/treasury-fx/curated/deposit-maturity-liquidity-coverage.html): 현금과 예금·차입·지급 예정의 금액·만기 일수를 넣으면 30일·90일 커버리지, 구간별 순현금흐름, 잔액이 가장 낮은 날이 나온다.
- [외상매출금 연령표·회수 순서 계산기](examples/receivables-payables/curated/receivables-aging-priority.html): 거래처별 미수금과 만기일, 기준일을 넣으면 연체 구간별 금액과 연체일수×금액 순의 회수 순서가 나온다.
- [외화예금 평가손익과 인출 순서](examples/treasury-fx/curated/fx-deposit-withdrawal-order.html): 통화별 외화 잔액·취득환율·현재환율과 원화 지출액을 넣으면 평가손익과 이익률·손실·잔액 순 인출 순서, 실현손익이 나온다.
- [외화예금·외화대출 잔액 동향](examples/banking-credit/curated/fx-deposit-loan-position.html): 통화별 기업·개인 외화예금과 외화대출, 환율을 넣으면 순포지션과 환율 구간별 증감이 나온다.
- [외화채권·채무 기말 환산 손익 계산기](examples/accounting/curated/fx-year-end-translation.html) (법령): 외화 채권·채무를 기말환율로 환산해 실현·미실현 손익과 결산 분개를 만든다.
- [자금이체 수수료·한도 분할 시뮬레이터](examples/receivables-payables/curated/transfer-fee-split-planner.html): 이체 총액, 건당·1일 한도, 수수료 구간표를 넣으면 분할 건수와 일수, 총 수수료, 전표별 계획표가 나온다.
- [전월세 전환율 계산기 · 보증금↔월세 환산](examples/payroll-benefits/curated/jeonse-wolse-conversion.html) (법령): 전세금, 보증금, 월세, 전환율을 넣으면 보증금과 월세를 서로 환산하고 후보 매물의 월 환산비용을 비교한다.
- [차입금 만기 사다리 · 금리 리픽싱 점검](examples/treasury-fx/curated/debt-maturity-ladder-repricing.html): 차입 건별 금액·만기일·금리·리픽싱 주기를 넣으면 연도별 만기 금액, 1년 이내 만기, 향후 12개월 리픽싱 예정, 금리 1%p 상승 때 이자 증가액이 나온다.
- [차입약정 재무비율 여유액 점검](examples/finance-ops/curated/debt-covenant-headroom.html): 약정 4건의 재무비율을 판정하고 위반 없이 더 빌릴 수 있는 금액과 EBITDA가 버티는 폭을 역산합니다.
- [투자안 NPV·IRR·회수기간 비교기](examples/treasury-fx/curated/npv-irr-payback-compare.html): 투자안별 연도 현금흐름과 할인율을 넣으면 NPV 순위, IRR, 단순·할인 회수기간, 누적 할인 현금흐름 그래프가 나온다.
- [WACC·기업가치 민감도 계산기](examples/treasury-fx/curated/wacc-terminal-value-sensitivity.html) (법령): 무위험수익률·시장수익률·베타·차입이자율·세율·부채 비중과 내년 현금흐름·성장률을 넣으면 WACC, 영구가치, 성장률·WACC 조합별 민감도 표가 나온다.

## 공시·내부통제

- [가상 회사 분기 실적 비교](examples/dashboards/curated/quarterly-earnings-compare.html) (법령): 가상 회사 일곱 곳 가운데 다섯 곳까지 골라 분기 매출·이익·부채비율을 전년 같은 분기와 견준다.
- [감사 표본 크기 간이 계산기](examples/disclosure-governance/curated/audit-sample-size.html) (법령): 모집단 크기와 허용·예상 이탈률, 신뢰수준을 넣으면 통제테스트 표본 수와 계통추출 목록이 나온다.
- [공시·IR 마감 역산 캘린더](examples/disclosure-governance/curated/disclosure-deadline-backplan.html) (법령): 공시 제출 목표일과 단계별 소요일을 넣으면 단계마다 시작일과 마감일, 남은 일수가 나온다.
- [공정가치 투입변수 민감도 표](examples/closing-assets/curated/fair-value-input-sensitivity.html) (법령): 기준 공정가치, 할인율, 영구성장률과 변화폭을 넣으면 조합별 민감도 표와 공시 문장 초안이 나온다.
- [보험사 지급여력·자산운용](examples/insurance-finance-gov/curated/insurer-solvency-asset-mix.html) (법령): 업권별 지급여력금액, 기준금액, 운용자산을 넣거나 고치면 지급여력비율, 권고선까지 여유액, 자산 비중이 나온다.
- [사업보고서 목차·첨부서류 작성 진행 점검표](examples/disclosure-governance/curated/annual-report-readiness.html) (법령): 사업보고서 항목과 첨부서류의 상태를 고르면 가중 진행률과 남은 항목이 나온다.
- [승인 한도 위임전결 기준표 점검](examples/disclosure-governance/curated/approval-authority-matrix.html): 업무별 기안자와 금액 구간별 승인자를 넣으면 미지정·중복·본인 승인·단독 승인·직급 역전 경고와 개정 전후 차이가 나온다.
- [의결정족수·배당가능이익 계산서](examples/disclosure-governance/curated/shareholder-vote-dividend-limit.html) (법령): 주식 수와 찬성 수, 순자산과 준비금을 넣으면 보통·특별결의 요건 충족 여부와 주당 배당 상한이 나온다.
- [재고실사 차이·평가손실 미리보기](examples/accounting/curated/inventory-count-variance.html) (법령): 장부와 실사 수량의 차이를 원인별로 나누고 평가손실 후보와 조정 후 재고를 추정한다.
- [재무제표 주석 항목 작성 점검표](examples/disclosure-governance/curated/disclosure-note-progress.html) (법령): 주석 항목마다 작성·해당없음·미작성과 사유를 고르면 진행률과 남은 항목 목록이 나온다.
- [주요사항보고서 제출 사유 1차 점검](examples/disclosure-governance/curated/material-event-report-check.html) (법령): 사건 유형과 발생일, 거래 금액과 재무 총액을 넣으면 제출 사유 해당 여부와 기한, 첨부 서류가 나온다.
- [직무분리(SoD) 권한 충돌 점검기](examples/finance-ops/curated/segregation-of-duties-check.html): 담당자별 권한표에서 함께 가지면 안 되는 조합을 찾고 충돌을 없애는 최소 회수안을 보여줍니다.

## 업무 도구

- [개인정보 형태 찾아 가리기 미리보기](examples/data-tools/curated/personal-info-masking-preview.html): 글을 붙여넣으면 전화번호·이메일·주민번호·계좌·카드 형태를 찾아 가린 글과 찾은 목록이 나온다.
- [계약 갱신·해지 통지 기한 역산 도구](examples/treasury-fx/curated/contract-notice-deadline-planner.html) (법령): 계약 만료일과 통지기간을 넣으면 통지 마감일, 남은 날, 계약별 일정과 준비 항목이 나온다.
- [계약서 조항·주의 표현 찾기 (1차 점검)](examples/cost-production/curated/contract-clause-review.html): 계약서 전문을 붙여 넣으면 확인할 조항 8종을 찾은 위치와 주의할 표현 목록이 나온다.
- [마일스톤 지연 영향·버퍼 소진 모니터](examples/cost-production/curated/milestone-buffer-monitor.html): 단계별 계획일과 지연 일수, 총 버퍼를 넣으면 남은 버퍼와 위험 단계, 뒤 단계로 밀리는 날짜가 나온다.
- [문서 버전 비교](examples/data-tools/curated/document-version-diff.html): 개정 전후 글을 붙여넣으면 추가·삭제·수정된 줄과 바뀐 낱말, 복사할 수 있는 변경 요약이 나온다.
- [사업자등록 정정·폐업 신고 체크 플래너](examples/vat-invoice/curated/business-closure-checklist.html) (법령): 변경 사유·날짜·사업자 형태·과세유형을 고르면 해야 할 신고와 기한, 준비물 체크리스트, 기한 산출표가 나온다.
- [엑셀 날짜·숫자 형식 혼합 정리](examples/data-tools/curated/excel-mixed-format-cleanup.html): 엑셀 범위를 붙여넣으면 열마다 형식이 다른 셀을 표시하고 고른 형식으로 통일한 표가 나온다.
- [엑셀 수식 오류 원인 후보 찾기](examples/data-tools/curated/excel-formula-error-helper.html): 엑셀 수식과 오류 코드를 넣으면 함수 구조, 원인 후보, 고친 수식 후보가 나온다.
- [전기요금 누진구간·계절별 요금 계산기](examples/cost-production/curated/residential-electricity-bill.html) (법령): 계절, 저압·고압, 월 사용량을 넣으면 주택용 전기요금과 항목별 청구 내역, 절감 후 요금이 나온다.
- [중복 행 탐지·키 기준 병합 미리보기](examples/data-tools/curated/table-join-duplicate-preview.html): 표 두 개를 붙여넣고 키 열을 고르면 중복 키, 병합 후 예상 행수, 값이 다른 칸이 나온다.
- [프로젝트 일정·크리티컬 패스 플래너](examples/cost-production/curated/critical-path-planner.html) (법령): 작업별 기간과 선행 작업, 시작일을 넣으면 완료 예정일, 임계경로, 작업별 여유와 간트 차트가 나온다.
- [회의록 액션아이템 후보 찾기](examples/data-tools/curated/meeting-action-items.html): 회의록을 붙여넣으면 할 일·담당·기한 후보 표가 나오고, 고친 뒤 CSV로 내보낸다.
- [CSV 정제 미리보기](examples/data-tools/curated/csv-cleanup-preview.html): CSV를 붙여넣으면 중복 행, 빈칸, 섞인 날짜 형식을 세어 보여 주고 고른 정제를 적용한 표와 CSV가 나온다.

## 개발·AI 도구

- [로그 시간대 변환·급증 구간 탐지](examples/dev-ai-tools/curated/log-error-spike-finder.html) (법령): 로그와 시간대, 구간 길이, 급증 배수를 넣으면 오류가 몰린 구간과 변환한 로그 표가 나온다.
- [로그 타임스탬프 정규화·시간대 변환 도구](examples/dev-ai-tools/curated/log-timestamp-normalizer.html) (법령): 여러 시각 표기가 섞인 로그를 넣으면 한 형식으로 바꿔 시간순으로 세우고, 못 읽은 줄은 이유를 보여 준다.
- [업무 자동화 ROI·회수기간 계산기](examples/finance-ops/curated/automation-roi-calculator.html): 업무 시간, 인건비, 재작업비, 구축비를 문장 속 빈칸에 넣으면 회수기간과 3년 누적 효과를 계산합니다.
- [에이전트 작업 로그 평가표](examples/dev-ai-tools/curated/agent-run-log-scorecard.html): 작업·결과·소요시간·실패유형을 붙여 넣으면 성공률, 평균 소요시간, 실패 유형별 건수가 나온다.
- [엑셀 업무 지시 단계별 프롬프트 나누기](examples/data-tools/curated/excel-prompt-step-splitter.html): 엑셀 작업 목표와 열 이름을 넣으면 입력·처리·검증 단계별 프롬프트와 검증표 CSV가 나온다.
- [포트·CIDR 서브넷 계산기](examples/dev-ai-tools/curated/subnet-port-calculator.html) (법령): IPv4 주소와 프리픽스를 넣으면 네트워크 범위, 호스트 수, 분할표가 나오고 포트 번호로 서비스명을 찾는다.
- [프롬프트 템플릿 빈칸 채우기](examples/dev-ai-tools/curated/prompt-template-filler.html): {{ }} 변수가 든 템플릿과 값을 넣으면 완성본과 미입력 변수 수가 나온다.
- [AI 답변과 근거 자료의 비슷한 문장 찾기](examples/dev-ai-tools/curated/answer-evidence-overlap.html): AI 답변과 근거 자료를 넣으면 문장마다 글자가 가장 많이 겹치는 자료 문장과 겹침 비율이 나온다.
- [AI 프롬프트 비용·토큰 예산 계산기](examples/finance-ops/curated/ai-token-budget-calculator.html): 가상 모델 3개의 토큰 단가로 월 비용과 예산 소진일을 비교하고 예산 안에서 쓸 수 있는 호출 수를 역산합니다.
- [JSON Schema 검증과 오류 위치 찾기](examples/dev-ai-tools/curated/json-schema-error-locator.html): 데이터 JSON과 스키마를 넣으면 통과율과 오류 경로가 나오고, 누르면 원문 위치를 고른다.
- [LLM 토큰 요금 고지서](examples/dev-ai-tools/curated/llm-token-cost-statement.html): 호출당 토큰, 호출 횟수, 단가, 캐시 비율을 넣으면 월 비용과 캐시 절감액, 호출량별 비용이 나온다.
- [UUID·ULID 생성·타임스탬프 해석](examples/dev-ai-tools/curated/uuid-ulid-decoder.html) (법령): UUID나 ULID를 붙여 넣으면 형식, 생성 시각, 중복, 글자순과 시각순의 차이가 나온다.
- [YAML·TOML 변환·들여쓰기 검증](examples/dev-ai-tools/curated/yaml-toml-converter.html) (법령): YAML이나 TOML을 넣으면 다른 형식으로 바꾼 결과와 줄 번호가 붙은 오류가 나온다.

## 경제·산업 통계

- [가계대출 잔액·대출금리·연체율](examples/banking-credit/curated/household-debt-loan-rates.html) (법령): 분기 가계신용 잔액과 월별 대출금리·연체율을 넣으면 증감과 추이, 최고·최저 시점이 나온다.
- [가전 생산·내수·수출 동향](examples/manufacturing/curated/home-appliance-shipments.html): 품목과 기준월을 고르면 생산지수, 내수·수출 출하와 비중, 전월·전년 대비, 성수기 비교가 나온다.
- [건강보험·장기요양 재정 대시보드](examples/dashboards/curated/health-insurance-reserve-forecast.html) (법령): 수입·지출 증가율 가정으로 적립금이 언제 바닥나는지 연도별로 계산한다.
- [건설 수주·미분양 주택 동향](examples/population-housing/curated/housing-orders-unsold-trend.html): 지역별 미분양, 착공·준공, 수주 누계를 넣으면 전년 같은 때와의 증감, 지역 막대, 연간 추이가 나온다.
- [건설공사 기성액·취업자 동향](examples/population-housing/curated/construction-progress-employment.html): 공종·발주자별 월간 기성액과 건설업 취업자를 넣으면 전년동월비, 공종 막대, 취업자 추이, 발주자 구성표가 나온다.
- [고객예탁금·신용잔고 동향](examples/capital-markets/curated/margin-loan-deposit-ratio.html): 월말 예탁금, 신용잔고, 반대매매를 DATA에 넣고 주의·경고 기준을 정하면 신용잔고 비율, 구간, 경고선까지 남은 금액이 나온다.
- [고교 학점제·진로선택 과목 이수 동향 대시보드](examples/health-education/curated/high-school-credit-electives.html): 학년도·지역·학년·과목군을 고르면 이수 학생·개설 과목·공동교육과정 운영과 과목군·지역 비교, 추이가 나온다.
- [고령인구·국민연금 수급 추이](examples/insurance-finance-gov/curated/elderly-pension-recipients.html) (법령): 연도별 인구와 연금 수급자 수를 넣으면 고령 비중, 노령화지수, 수급자·수급액 추이와 지역별 비중 순위가 나온다.
- [고용·물가·가계 지표](examples/rates-macro/curated/jobs-prices-household-board.html) (법령): 월·분기 지표를 넣으면 전월(전분기)·전년 대비, 기간 평균·최저·최고, 표와 CSV가 나온다.
- [공공도서관·독서 지표](examples/mobility-safety/curated/library-reading-indicators.html) (법령): 지역별 주민·도서관·장서·대출과 연령별 독서율을 넣으면 1인당 장서, 대출 증감, 독서율 추이와 연령별 비교가 나온다.
- [공공요금·서비스물가 동향](examples/prices-consumption/curated/utility-service-inflation.html): 항목별 상승률과 가중치를 넣으면 공공요금과 서비스물가의 가중평균, 두 묶음의 차이, 기여도 순위가 나온다.
- [공원별 탐방객 전년 비교](examples/energy-environment/curated/park-visitors-yoy.html): 공원별 월 탐방객 두 해 치를 넣으면 누적 증감률, 공원 순위, 최다 월, 월별 추이가 나온다.
- [관광·외래객 동향 대시보드](examples/dashboards/curated/tourism-receipts-breakdown.html): 관광수입 증감을 인원 몫과 1인당 지출 몫으로 나누고 국적별 비중을 본다.
- [교통사고 사망자·사고 유형 추이](examples/mobility-safety/curated/traffic-fatality-trend.html) (법령): 지역·연도·유형별 사고 건수와 사망자를 넣으면 전년 대비, 100건당 사망자, 유형 비중과 최대 10년 추이가 나온다.
- [구강건강·치과 진료 이용 동향](examples/health-education/curated/dental-checkup-visits.html): 지역·연도·연령을 고르면 구강검진 수검률과 진료 건수·진료비·의사 1인당 인구, 연령대·지역 비교와 추이가 나온다.
- [국가채무·국고채 금리 동향](examples/rates-macro/curated/government-debt-bond-yield-board.html) (법령): 연도별 국가채무·GDP와 만기별 금리를 넣으면 채무 비율, 만기 곡선, 금리차, 연도별 표가 나온다.
- [국제수지·외환보유액 동향](examples/rates-macro/curated/balance-of-payments-reserves-board.html) (법령): 월별 네 항목 수지와 외환보유액을 넣으면 경상수지, 흑자·적자 전환, 13개월 추이가 나온다.
- [기계산업 수주·생산 동향](examples/manufacturing/curated/machinery-orders-lead-lag.html): 수주 선을 몇 달 뒤로 밀지 고르면 생산지수와의 상관계수와 가장 비슷한 시차, 업종별 증감률이 나온다.
- [기업 부도·어음부도율 동향](examples/banking-credit/curated/bill-default-rate-trend.html): 월별 업종·지역 부도 업체 수와 부도·교환 금액을 넣으면 어음부도율 추이와 업종·지역 비교가 나온다.
- [기준금리·물가·환율 한눈에](examples/rates-macro/curated/policy-rate-cpi-fx-board.html) (법령): 월별 기준금리·물가지수·환율과 발표 예정일을 넣으면 증감, 설명 문장, 남은 날, CSV가 나온다.
- [내륙 컨테이너 기지(ICD) 처리 동향](examples/transport-logistics/curated/inland-depot-throughput.html): 기지별 수입·수출·환적 처리량, 장치 물량과 능력을 넣으면 처리량 증감, 장치율 경고, 점유율 변화가 나온다.
- [노동조합 조직률·단체협약](examples/insurance-finance-gov/curated/labor-union-density.html) (법령): 산업별 조직대상 근로자, 조합원, 협약 적용 인원을 넣거나 고치면 조직률 순위, 협약 적용률, 추이가 나온다.
- [노선별 항공 여객·화물 수송 동향](examples/transport-logistics/curated/air-route-passenger-cargo.html): 노선 구분별 반기 여객·화물을 넣거나 화면에서 고치면 전년 동기 대비, 증가를 이끈 노선, 국제선 비중과 연도별 추이가 나온다.
- [농산물 도매가격과 식품 물가 동향](examples/prices-consumption/curated/farm-wholesale-price-trend.html): 품목별 월평균 도매가격과 식품 물가지수를 넣으면 전년동월비 순위, 월별 추이, 최고·최저 달이 나온다.
- [농축수산물 생산자·소비자 가격 격차](examples/prices-consumption/curated/farm-retail-price-gap.html): 품목별 생산자 가격과 소비자 가격을 넣으면 격차율, 1년 전과의 차이, 품목 순위가 나온다.
- [다문화 출생·혼인 동향](examples/population-housing/curated/multicultural-birth-marriage.html) (법령): 지역별 전체·다문화 출생과 혼인 건수를 넣거나 고치면 비중, 지역 순위, 추이, 나이별 추정 구성이 나온다.
- [대학 등록금·고등교육 지표 대시보드](examples/health-education/curated/tuition-scholarship-trend.html): 설립 유형을 고르면 평균 등록금·충원율·장학금 총액의 최근 값과 전년 대비, 계열별 비교와 추이가 나온다.
- [도시가스 수요·요금 동향](examples/energy-environment/curated/city-gas-demand-weather-split.html) (법령): 권역·용도별 월 사용량, 단가, 기온을 넣으면 겨울 피크, 전년 대비 증감 중 기온 몫 추정, 월별 추이가 나온다.
- [디지털 결제·간편결제 동향](examples/banking-credit/curated/payment-method-mix.html): 연도별 이용금액·건수와 수단·업종 비중을 넣으면 증가율, 건당 금액, 업종 순위가 나온다.
- [미세먼지·대기질 동향](examples/energy-environment/curated/air-quality-monthly-trend.html) (법령): 지역별 PM2.5·PM10 월평균과 나쁨 일수를 넣으면 연평균, 전년 비교, 기준 초과 월, 지역 순위가 나온다.
- [반도체·디스플레이 수출 동향](examples/dashboards/curated/semiconductor-export-trend.html): 다섯 품목의 월별 수출액과 24개월 증감 칸, 수출국 비중을 기준 월별로 본다.
- [벤처투자·창업 동향](examples/capital-markets/curated/venture-investment-trend.html): 분기별 업종 투자액, 신규 법인 수, 벤처 창업 수를 DATA에 넣으면 전년 같은 분기 대비, 누적, 업종 비중이 나오고 CSV로 저장된다.
- [보험 수입보험료·손해율](examples/insurance-finance-gov/curated/insurance-loss-ratio.html) (법령): 종목별 수입보험료, 경과보험료, 발생손해액, 사업비를 넣으면 손해율, 사업비율, 합산비율과 전년 비교가 나온다.
- [비정규직 고용형태별 비중](examples/labor-market/curated/nonregular-employment-mix.html): 연도별 임금근로자와 고용형태별 인원·임금을 넣거나 고치면 비정규직 비중, 형태별 구성비, 정규직 대비 임금이 나온다.
- [빈일자리·구인배수 동향](examples/labor-market/curated/job-vacancy-ratio-trend.html): 산업·규모별 근로자, 빈일자리, 신규 구인과 산업별 구직자를 넣으면 구인배수 추이와 빈일자리율, 규모별 비교표가 나온다.
- [사망 원인·기대수명 동향](examples/health-education/curated/life-expectancy-death-causes.html): 성별과 연도를 고르면 기대수명·조사망률·사망 원인 순위·연령대별 사망률과 첫 해 대비 변화가 나온다.
- [산불 발생 동향](examples/energy-environment/curated/forest-fire-season-trend.html): 연도별 월 발생 건수, 지역별 건수, 피해·조림·산림 면적을 넣으면 봄철 비중, 건당 피해, 연도 추이, 지역 비중이 나온다.
- [산업생산·출하·재고 동향](examples/rates-macro/curated/industrial-output-shipment-inventory-board.html) (법령): 업종별 생산·출하·재고지수와 가동률을 넣으면 전년동월비, 재고/출하 비율, 업종 비교, CSV가 나온다.
- [상수도 보급·물 사용량](examples/energy-environment/curated/water-use-leakage-compare.html): 지역별 인구, 1인당 물 사용량, 보급률, 누수율을 넣으면 전체 가중평균 대비 차이, 순위, 누수율 추이가 나온다.
- [생산자물가지수 품목군별 흐름](examples/prices-consumption/curated/producer-price-index-contribution.html): 품목군 지수와 가중치를 넣거나 가중치를 고치면 총지수 등락률과 품목군별 기여도가 다시 계산되어 나온다.
- [생활물가지수·신선식품지수 대시보드](examples/prices-consumption/curated/living-cost-fresh-food-index.html): 품목군 지수와 가중치를 넣으면 생활물가 상승률, 신선식품 상승률, 총지수와의 격차, 품목군 기여도가 나온다.
- [서비스업 생산지수 업종별 비교](examples/rates-macro/curated/services-output-index-by-industry.html) (법령): 업종별 월 지수와 가중치를 넣으면 전체 지수, 전년동월비 순위, 13개월 추이가 나온다.
- [섬유·의류 생산·수출 동향](examples/manufacturing/curated/textile-apparel-exports.html): 품목군·기준월·집계 기간·환율을 넣으면 수출입액, 무역수지, 증감률 순위, 계절 지수, 지역 비중이 나온다.
- [소매판매·소비심리 대시보드](examples/prices-consumption/curated/retail-sales-consumer-sentiment.html): 소매판매액지수, 소비자심리지수, 온라인쇼핑 거래액을 넣으면 전년동월비, 100 위·아래 지속 개월, 품목군 기여가 나온다.
- [소형주택 임대료·주거비 부담 동향](examples/population-housing/curated/small-home-rent-burden.html) (법령): 지역·가구 유형·기간과 부담 기준(%)을 고르면 소득 대비 주거비 비율, 월세 상승률, 기준을 넘는 가구 유형이 나온다.
- [수입물가지수 계약통화 기준 대시보드](examples/prices-consumption/curated/import-price-currency-effect.html): 계약통화 기준 수입물가지수와 환율 지수를 넣으면 원화 기준 상승률, 환율 효과, 품목군별 기여도가 나온다.
- [수출입·환율·원자재 보고 화면](examples/rates-macro/curated/trade-fx-commodity-board.html) (법령): 월별 수출입과 환율·원자재의 두 시점 값을 넣으면 무역수지, 누적, 증감률, CSV가 나온다.
- [숙박·음식점업 생산·종사자](examples/mobility-safety/curated/hospitality-output-jobs.html) (법령): 지역별 생산지수와 업종별 종사자를 넣으면 전국 가중 평균, 전년 같은 분기 대비, 지역 순위와 업종 비교표가 나온다.
- [시내버스 노선·배차 간격 동향](examples/transport-logistics/curated/city-bus-headway.html): 노선별 왕복 시간과 첨두·비첨두 투입 대수를 넣으면 지역·유형별 배차 간격, 분포, 연도별 변화율이 나온다.
- [시멘트 생산·출하 동향](examples/manufacturing/curated/cement-output-stock-ratio.html): 기간과 재고율 상한을 넣으면 기말 재고율, 상한 초과·여유 물량, 재고 흐름, 권역별 비중이 나온다.
- [신혼부부·청년 가구 주거지원 이용 동향](examples/population-housing/curated/newlywed-youth-housing-support.html) (법령): 지역·연령대별 청년·신혼부부 가구와 이용 건수를 넣으면 이용률 격자, 정렬표, 연도별 추이가 나온다.
- [아동수당·부모급여 수급 동향](examples/insurance-finance-gov/curated/child-allowance-parent-benefit.html) (법령): 지역·연령별 수급 아동 수와 연도별 지급 단가를 넣으면 수급 인원, 연간 지급액, 1인당 월 지급액이 나온다.
- [어업·수산물 생산 동향](examples/mobility-safety/curated/fishery-production-by-species.html) (법령): 어종별 어획·양식 생산량과 위판금액을 넣으면 합계, 전년 대비, 10년 추이와 어종별 비중이 나온다.
- [여성 경제활동·경력단절 동향](examples/labor-market/curated/womens-career-break-trend.html): 연령대별 여성 인구·경제활동인구와 경력단절 사유별 인원을 넣으면 참가율, M자 골 깊이, 경력단절 비율과 사유 구성이 나온다.
- [연구개발·특허 동향](examples/insurance-finance-gov/curated/rd-patent-trend.html): 연도별 연구개발 투자액, 국내총생산, 분야별 특허 출원을 넣으면 GDP 대비 비중, 분야 비교, 추이가 나온다.
- [연령대별 경제활동참가율](examples/labor-market/curated/labor-participation-by-age.html): 연령대·성별 월별 참가율과 인구, 실업률을 넣으면 인구가중 참가율, 고용률, 남녀 차이, 전년동월비가 나온다.
- [영화·공연 관람 동향](examples/mobility-safety/curated/film-show-attendance.html): 장르별 월 관객 수와 공연 판매액을 넣으면 연간 합계, 전년 같은 기간 대비, 성수기와 장르별 비중이 나온다.
- [예금은행 여수신·예대율](examples/banking-credit/curated/loan-to-deposit-ratio.html) (법령): 예수금과 부문별 대출 잔액을 넣으면 예대율, 전월 대비 증감, 부문별 비중이 나온다.
- [온실가스 배출·탄소가격 대시보드](examples/dashboards/curated/carbon-cost-calculator.html) (법령): 배출량·무상할당량·가격을 넣어 배출권 매입 비용을 어림하고 부문별 배출과 가격 추이를 함께 본다.
- [외국인 근로자 체류자격별 현황](examples/labor-market/curated/foreign-workers-by-visa.html) (법령): 체류자격별로 연도마다 업종별·지역별 인원을 넣으면 총원, 전년비, 업종 구성비와 지역 표가 나온다.
- [외국인직접투자 동향](examples/capital-markets/curated/foreign-direct-investment.html): 업종·투자국·분기별 신고액과 도착액을 DATA에 넣으면 전년 동기 대비, 도착률, 누적, 업종·투자국 비중이 나온다.
- [외환시장 거래량·스왑레이트 동향](examples/rates-macro/curated/fx-turnover-swap-rate-board.html) (법령): 월별 거래량·영업일 수·만기별 스왑레이트를 넣으면 기간 일평균, 구성비, 만기 곡선이 나온다.
- [운수업 업종별 여객·화물 운송수입](examples/transport-logistics/curated/transport-revenue-by-industry.html): 업종별 연간 여객·화물 수입과 수송 실적을 넣거나 화면에서 고치면 전년·몇 년 전 대비, 업종 비중, 단위당 수입이 나온다.
- [은행 연체율·고정이하여신](examples/banking-credit/curated/bank-delinquency-npl.html) (법령): 부문별·은행권별 대출과 연체 금액, 분기 고정이하여신을 넣으면 연체율 추이와 은행권 비교가 나온다.
- [읍면동 인구소멸위험지수](examples/population-housing/curated/local-extinction-risk-index.html) (법령): 읍면동별 총인구·20~39세 여성·65세 이상 인구를 넣거나 고치면 위험지수, 단계, 지역별 비중과 단계 이동이 나온다.
- [의료기관·병상·의료인력 동향 대시보드](examples/health-education/curated/hospital-beds-workforce.html): 지역을 고르면 인구 천 명당 병상과 의료기관·병상·의료인력의 전년 대비, 인력 추이와 지역 순서가 나온다.
- [일별 전력 예비율과 월별 연료 가격](examples/energy-environment/curated/power-reserve-daily-fuel-price.html) (법령): 일별 공급능력·최대수요와 월별 연료 가격·발전량을 넣고 기준일을 고르면 예비율, 전일 비교, 발전원 비중, CSV가 나온다.
- [자동차 등록·전기차 보급 비중](examples/mobility-safety/curated/ev-registration-share.html): 지역별·연료별 자동차 등록대수를 넣으면 전기차 비중, 전월 대비 순증, 연료별 추이와 지역 순위가 나온다.
- [자동차 부품 생산·수출 동향](examples/manufacturing/curated/auto-parts-output-exports.html): 기간·지표·품목군을 고르면 생산·출하·재고 지수 추세와 품목군별 수출액·비중, 직전 같은 기간 대비가 나온다.
- [자영업자 업종·연령 구조](examples/insurance-finance-gov/curated/self-employed-industry-age.html): 업종별 연령 인원과 고용원 유무, 취업자 수를 넣거나 고치면 자영업자 비중, 연령 구성, 고용원 없는 비율이 나온다.
- [장래인구추계 연령대별 대시보드](examples/population-housing/curated/population-projection-dependency.html): 기준인구와 출산·사망·이동 가정을 넣으면 5년 단위 인구 피라미드, 부양비 추이, 시나리오 비교표가 나온다.
- [전력 수급·신재생 발전 비중](examples/dashboards/curated/power-mix-reserve-margin.html): 전원별 발전량과 최대전력·공급능력을 고쳐 가며 신재생 비중과 공급예비율을 본다.
- [정보통신업 생산·수출 동향](examples/manufacturing/curated/ict-exports-by-item.html): 기준월과 비교 대상을 고르고 수출액을 고치면 품목별 증감률·비중·기여도와 합계가 다시 계산된다.
- [정신건강 상담·자살예방 지표 대시보드](examples/health-education/curated/mental-health-counseling-rates.html) (법령): 지역·연도·연령대·지표를 고르면 상담 건수와 인구 10만 명당 값, 지역 비교와 추이가 나온다.
- [정유·석유화학 가동률 동향](examples/manufacturing/curated/refinery-petrochemical-utilization.html): 업종과 기간을 고르면 가동률 추세, 정기보수와 겹친 하락 구간, 생산량·재고 일수, 제품군 비중이 나온다.
- [조선 수주·수주잔고 동향](examples/manufacturing/curated/shipbuilding-orders-backlog.html): 선종을 고르면 수주량·인도량과 전년 말 잔고에서 계산한 연말 수주잔고, 증감률, 선종별 비중이 나온다.
- [주택가격지수·거래량·전세가율 대시보드](examples/population-housing/curated/home-price-jeonse-ratio.html) (법령): 지역별 월간 가격지수·거래량·전세가율을 넣으면 기준월 요약, 추이 그래프, 전세가율 순위표가 나온다.
- [중소기업·소상공인 경기 동향](examples/banking-credit/curated/small-business-outlook.html): 업종별 전망지수·매출 증감·창업·폐업 건수를 넣으면 전체 지수, 업종 비교, 순창업이 나온다.
- [증권시장 거래대금·시가총액 동향](examples/capital-markets/curated/stock-market-turnover-cap.html): 시장별 월별 거래대금과 시가총액을 DATA에 넣으면 합계, 전년 동월 대비 증감, 시장 비중과 월별 추이가 나온다.
- [지방재정 자립도 비교](examples/insurance-finance-gov/curated/local-finance-self-reliance.html) (법령): 지역별 예산, 자체수입, 세목별 지방세를 넣으면 재정자립도 순위와 추이, 세목 구성, 한 세목이 변할 때의 결과가 나온다.
- [지역별 인구·사업체·고용 대시보드](examples/dashboards/curated/regional-population-jobs-compare.html): 시도를 골라 인구·사업체·취업자 합계와 사업체 1곳당 인구를 비교한다.
- [지점별 폭염·강수 비교](examples/energy-environment/curated/heat-rain-region-compare.html) (법령): 지점별 연간 폭염·열대야·기온·태풍과 월 강수량을 넣으면 과거 평균 대비 차이, 지점 순위, 월별 강수 비교가 나온다.
- [채권시장 외국인 보유·만기 동향](examples/capital-markets/curated/foreign-bond-maturity-ladder.html) (법령): 채권 종류별 보유액, 월별 만기, 순매수, 상환을 DATA에 넣으면 만기 구간 분포, 잔액 변동, 잔액 유지에 필요한 월평균 순매수가 나온다.
- [철도 화물 품목별 수송·컨테이너 열차 동향](examples/transport-logistics/curated/rail-freight-by-commodity.html): 품목별 월간 철도 수송량과 거점·노선별 물량을 넣으면 전년 대비 증감, 계절 지수, 순위 표가 나온다.
- [철도·대중교통 이용 동향](examples/transport-logistics/curated/transit-ridership-by-mode.html): 교통수단별 연도별 일평균 수송 인원과 지역별 값을 넣으면 전년 대비, 지역 순서, 가중 평균 환승·정기권 비중이 나온다.
- [청년층 고용·취업 준비 동향](examples/labor-market/curated/youth-employment-trend.html) (법령): 성별·학력별 인구·취업자·실업자와 취업 준비 기간별 인원을 넣으면 고용률, 실업률, 준비 기간 비중과 집단별 차이가 나온다.
- [초·중·고 학령인구와 학생 수, 지역별 인구 구조](examples/population-housing/curated/school-age-population-pyramid.html) (법령): 지역별 인구·출생·학생 수를 넣으면 인구 피라미드, 초·중·고 학령인구(6~17세) 추정, 학생 수 추이와 증감 문장이 나온다.
- [축산물·사료 가격 동향 대시보드](examples/prices-consumption/curated/livestock-feed-price-trend.html): 축산물 도매가격과 사료 원료 가격을 넣으면 전년 동월 대비, 월별 추이, 축산물과 사료의 지수 비교가 나온다.
- [출생·혼인·가구 동향](examples/population-housing/curated/birth-marriage-household-trend.html): 연간 출생·혼인·합계출산율과 5년 주기 가구 조사를 넣으면 기준 연도 요약, 이중축 추이, 가구 유형 비중, 지역 비교가 나온다.
- [콘텐츠·게임 산업 동향](examples/manufacturing/curated/content-game-exports.html): 분야를 고르면 수출액, 전년 대비, 비중, 순위와 게임 이용률·OTT 이용 시간 추이가 나온다.
- [택배·우편 월별 물동량과 명절 피크](examples/transport-logistics/curated/parcel-mail-volume.html) (법령): 연도별 열두 달 택배·우편 건수와 설·추석 날짜를 넣으면 연간 합계, 피크 월, 비중, 명절 전월과 당월 비교가 나온다.
- [택시 호출 수요와 빈 차 부족](examples/mobility-safety/curated/taxi-demand-supply-gap.html): 요일·시간·지역별 호출과 빈 차 대수를 넣으면 최다 호출 시각, 빈 차가 모자란 시간과 지역별 부족 건수가 나온다.
- [투자자별 순매수](examples/capital-markets/curated/investor-net-buying.html): 시장·투자자·거래일별 매수와 매도 금액을 DATA에 넣으면 기간별 순매수 합계, 누적 추이, 순매수일과 일평균이 나온다.
- [파생상품 거래·미결제약정 동향](examples/capital-markets/curated/derivatives-open-interest.html): 상품별 거래량, 미결제약정, 만기 구간, 투자자군 순포지션을 DATA에 넣으면 증감, 만기 전후 변화, 만기 집중도가 나온다.
- [펀드 설정액·자금 유출입](examples/capital-markets/curated/fund-flow-balance.html): 유형별 시작 설정액과 월별 순유입을 넣거나 고치면 월말 설정액, 전월 대비, 유형별 비중과 추이가 나온다.
- [평생교육·성인학습 참여 동향](examples/labor-market/curated/adult-learning-participation.html) (법령): 지역·연도·연령대별 인구, 참여 인원, 유형별 수강 인원을 넣으면 참여율 추이, 유형별 비중, 지역 비교표가 나온다.
- [폐기물 발생·재활용 동향](examples/energy-environment/curated/waste-recycling-rate.html) (법령): 지역·종류·처리 방법별 폐기물 양과 목표 재활용률을 넣으면 재활용률, 목표까지 더 재활용할 양, 지역 순위가 나온다.
- [하천 수질·녹조 발생 동향](examples/energy-environment/curated/river-bod-algae-season.html) (법령): 하천 구간별 월 BOD와 녹조 일수를 넣으면 구간 등급, 전년 비교, 계절별 변화와 추세 어림이 나온다.
- [항만·항공 화물 물동량 추이](examples/transport-logistics/curated/port-air-cargo-trend.html): 항만별 월별 컨테이너 처리량과 항공 화물 톤수를 넣으면 전년 같은 달 대비 증감, 순위, 합계 비중과 추이 그래프가 나온다.
- [해운 운임지수·항만 물동량 보드](examples/transport-logistics/curated/freight-index-port-volume.html): 주간 운임지수와 항만별 월간 물동량을 넣으면 52주 전 대비, 기간 변동, 올해 누계와 전년 비교 표가 나온다.
- [화재 상황일지: 발생·원인·피해](examples/mobility-safety/curated/fire-incident-log.html) (법령): 지역별 월 화재 건수, 원인, 인명·재산 피해를 넣으면 전년 대비, 원인 비중, 월·계절별 추이와 지역 비교가 나온다.
- [ETF 순자산·거래 동향](examples/capital-markets/curated/etf-aum-fund-flow.html): 유형별 월말 순자산과 순유입, 종목별 거래대금을 DATA에 넣으면 기간 증감, 유형별 순유입, 거래 집중도가 나온다.
