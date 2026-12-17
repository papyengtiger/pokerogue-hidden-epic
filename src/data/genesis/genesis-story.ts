import type { AnotherStoryLine } from "#data/another/another-story";

// Narrative draft based on the confirmed chapter 4 synopsis.
const koPrologue: readonly AnotherStoryLine[] = [
  ["캡틴R", "모두 무사히 돌아왔군. 어나더에서 있었던 일을 보고해 주게."],
  ["시오니라", "아더 바이옴에서도 울트라차원과 비슷한 이상 현상을 확인했습니다. 네크로즈마와의 오해는 풀렸고요."],
  ["피아나", "레쿠쟈와 무한다이노도 같은 현상을 확인했대요. 녹색 옷의 신사에 관한 일도 신경 쓰이고요."],
  ["캡틴R", "그렇군. 아직 어느 쪽도 사건의 원인을 확정할 수는 없겠군."],
  ["비서", "캡틴, 모라스지방에서 구조된 트레이너의 보고서입니다. 정체불명의 사이보그에게 습격당했다고 합니다."],
  ["바닐라", "사이보그라면... 초코를 찾으러 갔을 때 만난 그 기계들과 관련이 있을까요?"],
  ["캡틴R", "목격자들은 그 개체가 뮤츠와 닮았다고 진술했네. 우리는 이 미스터리몬스터를 M.E.W.2.0이라 부르기로 했지."],
  ["캡틴R", "이번 임무는 그 개체와 군단의 정체를 조사하고 추가 피해를 막는 것이네. 모라스지방으로 출발해 주게!"],
];
const koBefore: Partial<Record<number, readonly AnotherStoryLine[]>> = {
  "8": [
    ["바닐라", "저 기계들... 초코를 찾을 때 만났던 로보키드예요!"],
    ["피아나", "여기에도 나타났다고? 그냥 우연은 아닌 것 같은데."],
    ["로보키드", "미확인 개체 감지. 침입자 제거 프로토콜 실행."],
    ["???", "로보키드 세 기, 출격."],
  ],
  "25": [
    ["로보키드", "선발 부대 응답 없음. 증원 요청."],
    ["???", "승인한다. 여섯 기를 투입하라."],
    ["달스", "저 통신을 들었습니까? 외부에서 명령을 내리고 있습니다."],
    ["피아나", "그럼 명령을 내리는 녀석을 찾아야겠네!"],
  ],
  "55": [
    ["M.F.O", "로보키드 부대와 합류 완료. 목표 확인."],
    ["???", "혼성 부대의 전투 데이터를 전송하라."],
    ["아마모", "전투 데이터라고요? 저 기계들은 우리를 관찰하는 건가요?"],
    ["피아나", "일단 눈앞의 상대부터 처리하자!"],
  ],
  "95": [
    ["M.F.O", "선행 부대 데이터 수신 완료. 요격 개시."],
    ["???", "미스터리우스에게도 데이터를 전송하라."],
    ["미린", "미스터리우스... 또 다른 지휘관의 이름일까요?"],
    ["달스", "확인할 때까지 경계합시다."],
  ],
  "145": [
    ["M.F.O", "여섯 기 배치 완료. 전투 기록 수집 시작."],
    ["???", "상대의 대응 능력을 확인하라."],
    ["시오니라", "정말 침입자를 제거하려는 것이라면, 왜 우리의 대응을 기록하는 걸까요?"],
    ["바닐라", "누군가 우리를 시험하고 있는 것 같아요."],
  ],
  "185": [
    ["M.F.O", "전투 형태 전환 명령 대기 중."],
    ["???", "전환을 승인한다. 새로운 형태의 전투력을 확인하라."],
    ["피아나", "디 아더에서도 저 기계의 외피가 벗겨졌었지. 다들 조심해!"],
    ["달스", "폭주할 가능성이 있습니다. 방심하지 마십시오."],
  ],
  "245": [
    ["M.N.O.2.4.8", "전투 부대 준비 완료."],
    ["???", "이번에는 처음부터 전투 형태로 상대하라. 결과를 직접 확인하겠다."],
    ["미린", "지휘자가 직접 결과를 확인한다니... 이 공격은 계획적입니다."],
    ["피아나", "그 녀석이 누군지 꼭 알아내자고!"],
  ],
  "295": [
    ["미스터리우스", "여기까지 왔군. 너희는 이 구역의 침입자다."],
    ["피아나", "네가 그 기계들에게 명령을 내린 거야?"],
    ["미스터리우스", "대답할 이유는 없다. 침입자를 제거한다."],
    ["???", "미스터리우스, 직접 확인하라."],
  ],
  "345": [
    ["미스터리우스", "지난 전투만으로는 충분하지 않다. 이번에는 군단과 함께 너희를 상대하겠다."],
    ["달스", "제거가 목적이라면 이런 방식의 재시험은 설명되지 않습니다."],
    ["미스터리우스", "너희가 어느 정도의 힘을 지녔는지 조사할 필요가 있다."],
    ["피아나", "이제야 본심을 조금 드러내는군. 좋아, 받아주지!"],
  ],
  "395": [
    ["미스터리우스", "조사 결과는 거의 충분하다. 마지막으로 군단 전체의 대응 시험을 실시한다."],
    ["???", "그 시험을 통과한다면 내게 보내라."],
    ["바닐라", "드디어 지휘자에게 갈 수 있는 건가요?"],
    ["피아나", "여기까지 왔는데 물러설 수는 없지!"],
  ],
  "400": [
    ["M.E.W.2.0", "기다리고 있었다, 로그탐사대."],
    ["바닐라", "저 모습... 보고서에 적혀 있던 M.E.W.2.0이에요!"],
    ["피아나", "그럼 통신으로 계속 명령을 내렸던 게 너였어?"],
    ["M.E.W.2.0", "그렇다. 그분이 말한 일행이 정말 너희인지 확인할 필요가 있었다."],
    ["달스", "그분이라니, 누구를 말하는 겁니까?"],
    [
      "M.E.W.2.0",
      "지금은 대답할 수 없다. 내가 직접 너희의 실력을 확인하겠다. 나와 맞설 수 있는 강자들인지 증명해 보아라.",
    ],
  ],
};
const koAfter: Partial<Record<number, readonly AnotherStoryLine[]>> = {
  "8": [
    ["로보키드", "전투 불능. 기록 전송..."],
    ["바닐라", "이번에도 누군가의 명령으로 움직이는 것 같아요."],
  ],
  "25": [
    ["???", "전투 결과 수신. 다음 부대에 전달한다."],
    ["달스", "통신이 끊겼습니다. 추적을 계속합시다."],
  ],
  "55": [
    ["???", "혼성 부대 데이터 확보. 다음 시험을 준비하라."],
    ["아마모", "시험이라니... 역시 이상해요."],
  ],
  "95": [
    ["M.F.O", "데이터 전송 완료."],
    ["피아나", "미스터리우스라는 이름, 기억해 두자."],
  ],
  "145": [
    ["???", "예상 이상의 대응 능력이다. 다음 전투 형태를 준비하라."],
    ["시오니라", "우리가 강해질수록 더 강한 부대를 보내는군요."],
  ],
  "185": [
    ["???", "전투 형태 시험 종료. 결과를 기록한다."],
    ["피아나", "휴... 저 정도로 폭주하는 기계들을 또 만나고 싶지는 않은데."],
  ],
  "245": [
    ["???", "충분한 데이터가 확보되었다. 미스터리우스, 다음은 네 차례다."],
    ["미린", "이제 군단을 지휘하는 개체와 접촉할 기회가 오겠군요."],
  ],
  "295": [
    ["미스터리우스", "흥미롭군. 결과를 보고하고 다시 돌아오겠다."],
    ["피아나", "잠깐! ...가 버렸네."],
  ],
  "345": [
    ["미스터리우스", "실력 확인 완료. 최종 확인이 남았다."],
    ["시오니라", "최종 확인이라... 이들의 목적이 무엇인지 끝까지 조사해야겠군요."],
  ],
  "395": [
    ["미스터리우스", "조건 충족. 앞으로 나아가라. 그분이 기다리고 계신다."],
    ["피아나", "좋아, 이제 직접 만나서 물어보자!"],
  ],
};
const koEnding: readonly AnotherStoryLine[] = [
  ["M.E.W.2.0", "훌륭하다. 너희가 그분이 말한 일행임을 확인했다. 너희의 실력을 인정하지."],
  ["피아나", "그래도 사람들에게 피해를 주면서까지 시험할 필요는 없었잖아!"],
  ["M.E.W.2.0", "조사는 끝났다. 나는 물러나겠다."],
  ["달스", "아직 밝혀내지 못한 부분이 있습니다. 하지만 우선 본부로 돌아갑시다."],
  ["캡틴R", "모두 수고했네. 군단의 정체와 지휘자는 밝혀냈지만, 배후에 대해서는 계속 조사해야겠군."],
  ["캡틴R", "오늘은 푹 쉬게. 이번 임무는 여기까지일세."],
  ["나레이션", "한편, 다른 곳에서는..."],
  ["M.E.W.2.0", "조사를 마쳤습니다. 말씀하셨던 일행이 맞습니다. 제게도 맞설 수 있을 정도의 힘을 지녔습니다."],
  [
    "녹색신사",
    "허허, 수고가 많았군 그래. 앞으로는 다른 이들에게 너무 소란 피우고 그러지 말게나. 너무 심해지면 곤란해지니 말이지. 허허.",
  ],
  ["M.E.W.2.0", "알겠습니다."],
];
const enPrologue: readonly AnotherStoryLine[] = [
  ["Captain R", "Welcome back, everyone. Tell me what happened in Another."],
  [
    "Phyco",
    "We found anomalies in the Other biome similar to those in Ultra Space. The misunderstanding with Necrozma has been resolved.",
  ],
  ["Zinnia", "Rayquaza and Eternatus noticed the same phenomena. And that gentleman in green is still on my mind."],
  ["Captain R", "I see. We cannot yet establish the cause."],
  ["Secretary", "Captain, a rescued Trainer in the Moras region reported an attack by an unidentified cyborg."],
  ["Vanilla", "A cyborg... Could it be related to the machines we met while searching for Choco?"],
  ["Captain R", "Witnesses say it resembles Mewtwo. We have designated this Mystery Monster M.E.W.2.0."],
  ["Captain R", "Investigate the creature and its legion, and prevent further harm. Head to the Moras region!"],
];
const enBefore: Partial<Record<number, readonly AnotherStoryLine[]>> = {
  "8": [
    ["Vanilla", "Those machines... They are the Robokid units we met while searching for Choco!"],
    ["Zinnia", "They are here too? That cannot be a coincidence."],
    ["Robokid", "Unidentified entities detected. Executing intruder removal protocol."],
    ["???", "Deploy three Robokid units."],
  ],
  "25": [
    ["Robokid", "Advance unit unresponsive. Requesting reinforcements."],
    ["???", "Approved. Deploy six units."],
    ["Dulse", "Did you hear that transmission? Someone is giving them orders."],
    ["Zinnia", "Then we need to find whoever is giving those orders!"],
  ],
  "55": [
    ["M.F.O", "Robokid squad joined. Target confirmed."],
    ["???", "Transmit the combined squad combat data."],
    ["Zossie", "Combat data? Are those machines observing us?"],
    ["Zinnia", "First, let us deal with the opponents in front of us!"],
  ],
  "95": [
    ["M.F.O", "Advance squad data received. Beginning interception."],
    ["???", "Send the data to Mysterius as well."],
    ["Soliera", "Mysterius... Could that be another commander?"],
    ["Dulse", "Stay alert until we know more."],
  ],
  "145": [
    ["M.F.O", "Six units deployed. Recording combat data."],
    ["???", "Assess their ability to respond."],
    ["Phyco", "If they only want to eliminate intruders, why record our responses?"],
    ["Vanilla", "It feels like someone is testing us."],
  ],
  "185": [
    ["M.F.O", "Awaiting combat form conversion order."],
    ["???", "Conversion approved. Assess the new form in combat."],
    ["Zinnia", "Those machines lost their shells in The Other too. Watch out, everyone!"],
    ["Dulse", "They may go berserk. Do not lower your guard."],
  ],
  "245": [
    ["M.N.O.2.4.8", "Combat squad ready."],
    ["???", "Engage in combat form from the start. I will review the results myself."],
    ["Soliera", "The commander will review the results personally... These attacks are deliberate."],
    ["Zinnia", "We are going to find out who that is!"],
  ],
  "295": [
    ["Mysterius", "You have made it this far. You are intruders in this area."],
    ["Zinnia", "Are you the one giving orders to those machines?"],
    ["Mysterius", "I have no reason to answer. Intruders must be eliminated."],
    ["???", "Mysterius, verify their abilities yourself."],
  ],
  "345": [
    ["Mysterius", "The previous battle was insufficient. This time I will face you alongside the legion."],
    ["Dulse", "If elimination is the objective, this repeated test makes no sense."],
    ["Mysterius", "We need to determine the extent of your power."],
    ["Zinnia", "Finally, a little honesty. Very well, we accept!"],
  ],
  "395": [
    ["Mysterius", "The investigation is nearly complete. One final combined squad assessment."],
    ["???", "If they pass, send them to me."],
    ["Vanilla", "Will we finally reach the commander?"],
    ["Zinnia", "We have come too far to turn back now!"],
  ],
  "400": [
    ["M.E.W.2.0", "I have been waiting, Rogue Expedition Team."],
    ["Vanilla", "That appearance... It is M.E.W.2.0 from the report!"],
    ["Zinnia", "So you were giving all those orders over the transmissions?"],
    ["M.E.W.2.0", "Correct. I needed to verify that you were the ones he spoke of."],
    ["Dulse", "He? Who are you referring to?"],
    [
      "M.E.W.2.0",
      "I cannot answer that now. I will assess your strength personally. Prove that you are worthy opponents. ",
    ],
  ],
};
const enAfter: Partial<Record<number, readonly AnotherStoryLine[]>> = {
  "8": [
    ["Robokid", "Combat disabled. Transmitting record..."],
    ["Vanilla", "They seem to be following someone’s orders again."],
  ],
  "25": [
    ["???", "Combat result received. Forwarding to the next squad."],
    ["Dulse", "The signal is gone. Let us continue the investigation."],
  ],
  "55": [
    ["???", "Combined squad data acquired. Prepare the next test."],
    ["Zossie", "A test...? Something is definitely strange."],
  ],
  "95": [
    ["M.F.O", "Data transmission complete."],
    ["Zinnia", "Remember that name: Mysterius."],
  ],
  "145": [
    ["???", "Their responses exceed expectations. Prepare the next combat form."],
    ["Phyco", "The stronger we prove ourselves, the stronger the squads they deploy."],
  ],
  "185": [
    ["???", "Combat form test complete. Recording results."],
    ["Zinnia", "Whew... I would rather not face more machines going berserk like that."],
  ],
  "245": [
    ["???", "Sufficient data acquired. Mysterius, you are next."],
    ["Soliera", "We may finally have a chance to meet one of their leaders."],
  ],
  "295": [
    ["Mysterius", "Intriguing. I will report the results and return."],
    ["Zinnia", "Wait! ...Gone already."],
  ],
  "345": [
    ["Mysterius", "Strength assessment complete. Final verification remains."],
    ["Phyco", "Final verification... We must investigate their purpose to the end."],
  ],
  "395": [
    ["Mysterius", "Conditions met. Proceed. He awaits you."],
    ["Zinnia", "Good. Now let us ask him ourselves!"],
  ],
};
const enEnding: readonly AnotherStoryLine[] = [
  ["M.E.W.2.0", "Impressive. You are indeed the ones he spoke of. I acknowledge your strength."],
  ["Zinnia", "There was no need to harm people just to test us!"],
  ["M.E.W.2.0", "The investigation is complete. I shall withdraw."],
  ["Dulse", "There are still unanswered questions. For now, let us return to headquarters."],
  [
    "Captain R",
    "Well done, everyone. We identified the legion and its commander, but we must keep investigating who is behind them.",
  ],
  ["Captain R", "Rest well today. That concludes this mission."],
  ["Narrator", "Meanwhile, elsewhere..."],
  [
    "M.E.W.2.0",
    "The investigation is complete. They are the ones you spoke of. They possess the strength to stand against me.",
  ],
  [
    "Gentleman in Green",
    "Ho ho, well done. Try not to cause too much trouble for others in the future. Things could become difficult if it goes too far. Ho ho.",
  ],
  ["M.E.W.2.0", "Understood."],
];

export function getGenesisPrologue(language: string): readonly AnotherStoryLine[] {
  return language?.startsWith("ko") ? koPrologue : enPrologue;
}
export function getGenesisEncounterStory(wave: number, language: string): readonly AnotherStoryLine[] {
  return (language?.startsWith("ko") ? koBefore : enBefore)[wave] ?? [];
}
export function getGenesisVictoryStory(wave: number, language: string): readonly AnotherStoryLine[] {
  return (language?.startsWith("ko") ? koAfter : enAfter)[wave] ?? [];
}
export function getGenesisEnding(language: string): readonly AnotherStoryLine[] {
  return language?.startsWith("ko") ? koEnding : enEnding;
}
