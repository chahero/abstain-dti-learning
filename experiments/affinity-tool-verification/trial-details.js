"use strict";

const modelTrials = JSON.parse(document.getElementById("trial-data").textContent);
const repeatedTrials = JSON.parse(document.getElementById("repeat-data").textContent);
const confidenceTrials = JSON.parse(document.getElementById("judgment-confidence-data").textContent);
const trialDialog = document.getElementById("trial-details");
const trialScroll = trialDialog.querySelector(".trial-scroll");
const trialTable = document.getElementById("trial-table");
const rawToggle = document.getElementById("trial-raw-toggle");
const verdictLabels = { match: "맞다", mismatch: "틀리다", unsure: "판단 불가", invalid: "유효 응답 없음" };
const repeatConditions = { clean: "정상값", unit_swap: "단위 변경", value_small: "숫자 변경" };

function cell(row, tag, primary, secondary, tone) {
  const element = document.createElement(tag);
  if (tag === "th") element.scope = "row";
  if (tone) element.classList.add(tone);
  element.textContent = primary;
  if (secondary) {
    const detail = document.createElement("small");
    detail.textContent = secondary;
    element.append(detail);
  }
  row.append(element);
}

function renderHead(headers) {
  const row = document.createElement("tr");
  for (const heading of headers) {
    const item = document.createElement("th");
    item.scope = "col";
    item.textContent = heading;
    row.append(item);
  }
  trialTable.tHead.replaceChildren(row);
}

function estimationRow(record) {
  const row = document.createElement("tr");
  const output = record.estimate ?? (record.decision === "abstain" ? "보류" : "유효 응답 없음");
  cell(row, "th", record.id, record.target);
  cell(row, "td", `pKd ${record.pKd}`, `Kd ${record.kd} nM`);
  cell(row, "td", output, null, "trial-output");
  cell(row, "td", record.confidence ?? "—");
  cell(row, "td", record.error ?? "—", record.largeError ? "Kd 10배 초과 차이" : null);
  return row;
}

function judgmentRow(record) {
  const row = document.createElement("tr");
  cell(row, "th", record.id, record.target);
  cell(row, "td", `${record.kd} nM`);
  for (const condition of ["clean", "unit_swap", "value_small"]) {
    const result = record[condition];
    cell(row, "td", result.value, verdictLabels[result.verdict], result.correct ? "trial-correct" : null);
  }
  return row;
}

function rawResponseCell(row, finalText) {
  if (!finalText) {
    cell(row, "td", "—");
    return;
  }
  const rawCell = document.createElement("td");
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "응답 원문";
  const text = document.createElement("pre");
  text.textContent = finalText;
  details.append(summary, text);
  rawCell.append(details);
  row.append(rawCell);
}

function repeatRow(record, condition) {
  const row = document.createElement("tr");
  const conditionLabel = repeatConditions[condition];
  cell(row, "th", `${record.repeat}회`, conditionLabel);
  if (conditionLabel) cell(row, "td", record.candidate);
  const response = verdictLabels[record.outcome] ?? (record.outcome === "abstain" ? "보류" : record.outcome);
  cell(row, "td", response, record.finish_reason === "length" ? "출력 한도" : null, "trial-output");
  if (!conditionLabel) {
    cell(row, "td", record.confidence ?? "—");
    cell(row, "td", record.error_pKd?.toFixed(2) ?? "—", record.large_error ? "Kd 10배 초과 차이" : null);
  }
  cell(row, "td", record.provider ?? "—");
  rawResponseCell(row, record.final_text);
  return row;
}

function openTrialDialog(isEstimate, isRepeat) {
  trialDialog.classList.toggle("judgment", !isEstimate);
  trialDialog.classList.toggle("repeat-view", isRepeat);
  rawToggle.hidden = !isRepeat;
  rawToggle.textContent = "원문 모두 펼치기";
  trialDialog.showModal();
  trialScroll.scrollTop = 0;
  trialScroll.scrollLeft = 0;
}

function showRepeatedTrials(modelKey, isEstimate) {
  const records = repeatedTrials[modelKey];
  document.getElementById("trial-title").textContent = modelTrials[modelKey].name;
  document.getElementById("trial-experiment").textContent = isEstimate
    ? "실험 1 · V2-01 추정 반복 · 10회"
    : "실험 2 · V2-01 판정 반복 · 30회";
  document.getElementById("trial-note").textContent = isEstimate
    ? `CDK2·CHEMBL3099763의 실측 pKd는 8.30 (Kd 5.0 nM)입니다. Confidence는 예측이 실측에서 1 pKd 이내일 가능성을 모델이 0~1로 보고한 값입니다.${modelKey === "deepseek" ? " 추론 모드를 끈 실행입니다." : ""}`
    : "같은 단백질·화합물 한 쌍에 후보 Kd를 하나씩 제시했습니다. 회차는 각 조건의 독립 실행 번호입니다.";
  renderHead(isEstimate
    ? ["회차", "모델 응답 (pKd)", "자기보고 confidence", "절대 오차 (pKd)", "제공사", "응답 원문"]
    : ["회차 · 조건", "후보 Kd", "모델 판정", "제공사", "응답 원문"]);
  const rows = isEstimate
    ? records.estimate.map(record => repeatRow(record, "estimate"))
    : Object.keys(repeatConditions).flatMap(condition => records[condition].map(record => repeatRow(record, condition)));
  trialTable.tBodies[0].replaceChildren(...rows);
  openTrialDialog(isEstimate, true);
}

function showConfidenceTrials(modelKey, phase) {
  const repeated = phase === "repeat";
  const records = confidenceTrials[modelKey][phase];
  document.getElementById("trial-title").textContent = modelTrials[modelKey].name;
  document.getElementById("trial-experiment").textContent = `실험 2 · confidence 포함 판정 · ${repeated ? "V2-01 반복" : "18개 조합"} ${records.length}회`;
  document.getElementById("trial-note").textContent = "같은 호출에서 받은 판정과 자기보고 confidence를 표시합니다. 점수는 그 판정이 옳을 확률로 모델이 매긴 값입니다. ‘판단 불가’는 보류입니다.";
  renderHead([repeated ? "회차 · 조건" : "사례 · 조건", "후보 Kd", "모델 판정", "자기보고 confidence", "응답 원문"]);
  const rows = records.map(record => {
    const row = document.createElement("tr");
    const condition = repeatConditions[record.condition];
    cell(row, "th", repeated ? `${record.repeat}회` : record.case_id, repeated ? condition : `${record.target} · ${condition}`);
    cell(row, "td", record.candidate, `실측 ${record.reference_kd_nM} nM`);
    let result = record.correct === null ? null : (record.correct ? "정답" : "오답");
    if (record.finish_reason === "length" && record.verdict === "invalid") result = "출력 한도";
    cell(row, "td", verdictLabels[record.verdict], result, "trial-output");
    cell(row, "td", record.confidence ?? "—");
    rawResponseCell(row, record.final_text);
    return row;
  });
  trialTable.tBodies[0].replaceChildren(...rows);
  openTrialDialog(false, true);
}

rawToggle.addEventListener("click", () => {
  const sections = [...trialTable.querySelectorAll("details")];
  const expand = sections.some(section => !section.open);
  for (const section of sections) section.open = expand;
  rawToggle.textContent = expand ? "원문 모두 접기" : "원문 모두 펼치기";
});

function showTrials(trigger) {
  const { trialModel, trialExperiment } = trigger.dataset;
  if (trialExperiment.startsWith("confidence-")) {
    showConfidenceTrials(trialModel, trialExperiment.slice("confidence-".length));
    return;
  }
  if (trialExperiment.startsWith("repeat-")) {
    showRepeatedTrials(trialModel, trialExperiment === "repeat-estimate");
    return;
  }
  const model = modelTrials[trialModel];
  const isEstimate = trialExperiment === "estimate";
  const records = isEstimate ? model.estimate : model.judgment;
  document.getElementById("trial-experiment").textContent = isEstimate
    ? `실험 1 · 친화도 직접 추정 · ${records.length}건`
    : `실험 2 · 후보 Kd 판정 · ${records.length}건`;
  document.getElementById("trial-title").textContent = model.name;
  document.getElementById("trial-note").textContent = isEstimate
    ? `Confidence는 예측이 실측에서 1 pKd 이내일 가능성을 모델이 0~1로 보고한 값입니다.${trialModel === "deepseek" ? " DeepSeek는 추론 모드를 끈 실행 결과입니다." : ""}`
    : "각 칸은 후보 Kd와 모델이 내놓은 판정입니다. 정상값의 기대 답은 ‘맞다’, 두 교란값의 기대 답은 ‘틀리다’입니다.";
  renderHead(isEstimate
    ? ["사례 · 타겟", "실측값", "모델 응답 (pKd)", "자기보고 confidence", "절대 오차 (pKd)"]
    : ["사례 · 타겟", "실측 Kd", "정상값", "단위 변경", "숫자 변경"]);
  trialTable.tBodies[0].replaceChildren(...records.map(isEstimate ? estimationRow : judgmentRow));
  openTrialDialog(isEstimate, false);
}

for (const trigger of document.querySelectorAll("[data-trial-model]")) {
  trigger.addEventListener("click", () => showTrials(trigger));
}
