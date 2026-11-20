import { timedEventManager } from "#app/global-event-manager";
import { anotherStory } from "#data/another/another-story";
import { globalScene } from "#app/global-scene";
import { modifierTypes } from "#data/data-lists";
import { getCharVariantFromDialogue } from "#data/dialogue";
import { BiomeId } from "#enums/biome-id";
import { GameModes } from "#enums/game-modes";
import { PlayerGender } from "#enums/player-gender";
import { TrainerSlot } from "#enums/trainer-slot";
import { TrainerType } from "#enums/trainer-type";
import { BattlePhase } from "#phases/battle-phase";
import { achvs } from "#system/achv";
import { vouchers } from "#system/voucher";
import { randSeedItem } from "#utils/common";
import i18next from "i18next";

/**
 * 어나더 네크로즈마 보스전 대사 재생용 공통 함수.
 * 실제 호출 시점은 네크로즈마의 등장/폼체인지/최종 승리 담당 페이즈에서 연결해야 합니다.
 * 트레이너 승리만으로 네크로즈마 보스전을 종료시키지 않도록 별도 함수로 둡니다.
 */
export function showAnotherNecrozmaStory(
  segment: "necrozmaIntro" | "necrozmaPhaseTwo" | "necrozmaPhaseThree" | "ending",
  onComplete: () => void,
): void {
  const lines = anotherStory[segment];
  const advance = (index: number): void => {
    if (index >= lines.length) {
      onComplete();
      return;
    }
    const [speaker, message] = lines[index];
    globalScene.ui.showDialogue(message, speaker, null, () => advance(index + 1));
  };
  advance(0);
}

/** 디 아더 보스전 승리 스토리: 트레이너전/야생전 공통. */
export function showTheOtherMfoVictoryStory(wave: number, onComplete: () => void): void {
  const female = globalScene.gameData.gender === PlayerGender.FEMALE;
  const korean = (i18next.resolvedLanguage ?? i18next.language ?? "ko").startsWith("ko");
  type Line = [string, string];
  let ko: Line[];
  let en: Line[];

  if (wave === 25) {
    ko = [
      ["M.F.O", "………."],
      ["M.F.O", "로보키드 3기, 전투 불능."],
      ["M.F.O", "대상의 전투 능력…… 예상 수치 초과."],
      ...(female
        ? ([
            ["핀", "휴우…… 정말 힘들었어!"],
            ["미로", "그런데 저 녀석은 왜 직접 싸우지 않는 거지?"],
            ["미지", "잠깐! 아직 물어볼 게 있어!"],
          ] as Line[])
        : ([
            ["미지", "휴우…… 겨우 이겼어!"],
            ["아이비", "그런데 저 녀석은 직접 싸울 생각이 없는 건가?"],
            ["미로", "잠깐! 아직 물어볼 게 있어!"],
          ] as Line[])),
      ["M.F.O", "추가 교전은 불필요."],
      ["M.F.O", "관측 기록을 갱신한다."],
      ["시스템", "M.F.O는 모습을 감췄다."],
      ...(female
        ? ([
            ["핀", "가 버렸어…… 대체 정체가 뭐지?"],
            ["미로", "적어도 저 기계들과 관련 있는 녀석인 건 확실해."],
            ["미지", "계속 수색하자. 나중에 다시 만날 수도 있어."],
          ] as Line[])
        : ([
            ["미지", "가 버렸네…… 대체 뭐였을까?"],
            ["아이비", "로보키드를 부릴 수 있다는 건 확실해졌어."],
            ["미로", "일단 계속 가자. 또 만날지도 모르니까."],
          ] as Line[])),
    ];
    en = [
      ["M.F.O", "........."],
      ["M.F.O", "Three Robokid units incapacitated."],
      ["M.F.O", "Target combat capability exceeds expectations."],
      ...(female
        ? ([
            ["Finn", "Phew... That was tough!"],
            ["Miro", "Why isn't that thing fighting us itself?"],
            ["Miji", "Wait! We still have questions!"],
          ] as Line[])
        : ([
            ["Miji", "Phew... We made it!"],
            ["Ivy", "Does that thing have no intention of fighting itself?"],
            ["Miro", "Wait! We still have questions!"],
          ] as Line[])),
      ["M.F.O", "Further engagement unnecessary."],
      ["M.F.O", "Updating observation records."],
      ["System", "M.F.O disappeared."],
      ...(female
        ? ([
            ["Finn", "It's gone... What was that?"],
            ["Miro", "At least it's connected to those machines."],
            ["Miji", "Let's keep searching. We may meet it again."],
          ] as Line[])
        : ([
            ["Miji", "It left... What was that?"],
            ["Ivy", "We know it commands those Robokids."],
            ["Miro", "Let's continue. We might run into it again."],
          ] as Line[])),
    ];
  } else if (wave === 55) {
    ko = [
      ["M.F.O", "………."],
      ["M.F.O", "로보키드 6기, 전투 불능."],
      ["M.F.O", "재검증 실패. 대상 전투 능력 재평가."],
      ...(female
        ? ([
            ["핀", "하아…… 이번엔 진짜 힘들었어!"],
            ["미로", "여섯 대를 상대했는데도 아직 부족하다는 거야?"],
            ["미지", "우리를 계속 시험하는 이유가 뭐지?"],
          ] as Line[])
        : ([
            ["미지", "하아…… 여섯 대나 상대하려니 정말 힘들었어."],
            ["아이비", "이 정도면 저 녀석도 포기할 때가 되지 않았어?"],
            ["미로", "넌 대체 뭘 확인하려는 거야?"],
          ] as Line[])),
      ["M.F.O", "현재 전력으로는 목표 달성 불가."],
      ["M.F.O", "다음 교전에서는 직접 대응한다."],
      ["시스템", "M.F.O는 다시 모습을 감췄다."],
      ...(female
        ? ([
            ["미로", "다음에는 직접 싸우겠다는 뜻인가?"],
            ["핀", "으으…… 벌써부터 불길한데."],
            ["미지", "경계하면서 움직이자. 초코도 계속 찾아야 하니까."],
          ] as Line[])
        : ([
            ["아이비", "직접 대응한다고……? 설마 다음엔 저 녀석이 싸우려는 거야?"],
            ["미지", "어쩐지 점점 더 위험해지는 것 같아……."],
            ["미로", "그래도 초코를 찾는 게 먼저야. 계속 가자."],
          ] as Line[])),
      ["시스템", "그러나 일행이 미처 눈치채지 못한 곳에서, 누군가가 그 광경을 지켜보고 있었다."],
      ["피아나", "………."],
      ["피아나", "저 녀석들…… 생각보다 제법인데?"],
      ["피아나", "후후, 재미있어지겠어."],
      ["시스템", "피아나는 아무런 기척도 남기지 않은 채 자리를 떠났다."],
    ];
    en = [
      ["M.F.O", "........."],
      ["M.F.O", "Six Robokid units incapacitated."],
      ["M.F.O", "Revalidation failed. Reassessing target capabilities."],
      ...(female
        ? ([
            ["Finn", "Phew... That was tough!"],
            ["Miro", "Six weren't enough either?"],
            ["Miji", "Why do you keep testing us?"],
          ] as Line[])
        : ([
            ["Miji", "Phew... Six was exhausting!"],
            ["Ivy", "Isn't it time that thing gave up?"],
            ["Miro", "What are you trying to find out?"],
          ] as Line[])),
      ["M.F.O", "Current forces insufficient."],
      ["M.F.O", "Next encounter: direct engagement."],
      ["System", "M.F.O disappeared again."],
      ...(female
        ? ([
            ["Miro", "So next time it'll fight us itself?"],
            ["Finn", "That sounds ominous..."],
            ["Miji", "Stay alert. We still need to find Choco."],
          ] as Line[])
        : ([
            ["Ivy", "Direct engagement...? Does that mean it'll fight us next time?"],
            ["Miji", "Things are getting dangerous..."],
            ["Miro", "Let's keep going. Finding Choco comes first."],
          ] as Line[])),
      ["System", "Unnoticed by the team, someone had been observing everything from the shadows."],
      ["Zinnia", "........."],
      ["Zinnia", "Those kids... better than I expected."],
      ["Zinnia", "Heh. Now this is getting interesting."],
      ["System", "Zinnia slipped away without a trace."],
    ];
  } else if (wave === 195) {
    ko = [
      ["N.O.2.4.8", "……시스템…… 한계 초과……."],
      ["N.O.2.4.8", "폭주 출력으로도…… 목표 제압 실패……."],
      ...(female
        ? ([
            ["핀", "하아…… 이번엔 정말 끝난 거지?"],
            ["미로", "아까는 정말 통제가 안 되는 것 같았어."],
            ["미지", "왜 이렇게까지 우리를 막으려는 거야?"],
          ] as Line[])
        : ([
            ["미지", "하아…… 정말 무서웠어."],
            ["아이비", "마지막엔 자기 자신도 제어하지 못한 것 같았어."],
            ["미로", "이제 그만해. 대체 뭘 지키려는 거지?"],
          ] as Line[])),
      ["N.O.2.4.8", "……응답…… 불가……."],
      ["N.O.2.4.8", "동력 저하. 기능 정지 절차…… 실행……."],
      ["시스템", "N.O.2.4.8의 기계음이 끊기고, 기체는 움직임을 멈췄다."],
      ...(female
        ? ([
            ["미로", "정말 끝난 건가……?"],
            ["핀", "우리도 여기서 오래 머물면 안 될 것 같아."],
            ["미지", "초코를 찾아야 해. 계속 가자."],
          ] as Line[])
        : ([
            ["아이비", "이젠 정말 멈춘 것 같네……."],
            ["미지", "그래도 마음이 편하진 않아."],
            ["미로", "초코를 찾으러 가자. 아직 할 일이 남았어."],
          ] as Line[])),
    ];
    en = [
      ["N.O.2.4.8", "...System... beyond operational limits..."],
      ["N.O.2.4.8", "Even berserk output... target suppression failed..."],
      ...(female
        ? ([
            ["Finn", "Is it really over now?"],
            ["Miro", "It seemed completely out of control."],
            ["Miji", "Why are you so determined to stop us?"],
          ] as Line[])
        : ([
            ["Miji", "That was terrifying..."],
            ["Ivy", "It couldn't even control itself at the end."],
            ["Miro", "Stop this. What are you trying to protect?"],
          ] as Line[])),
      ["N.O.2.4.8", "...Unable... to respond..."],
      ["N.O.2.4.8", "Power depleted. Initiating shutdown..."],
      ["System", "The machine fell silent and stopped moving."],
      ...(female
        ? ([
            ["Miro", "Is it finally over...?"],
            ["Finn", "We shouldn't stay here."],
            ["Miji", "We still have to find Choco. Let's go."],
          ] as Line[])
        : ([
            ["Ivy", "Looks like it really stopped..."],
            ["Miji", "I still feel uneasy."],
            ["Miro", "Let's find Choco. We're not done yet."],
          ] as Line[])),
    ];
  } else if (wave === 145) {
    ko = [
      ["N.O.2.4.8", "………!?"],
      ["N.O.2.4.8", "오류…… 전투 결과가 예측값을 초과……."],
      ["N.O.2.4.8", "제2전투형태에서도…… 목표 제압 실패……."],
      ...(female
        ? ([
            ["핀", "하아…… 심장이 멎는 줄 알았어!"],
            ["미로", "변신까지 하다니…… 정말 끝이 없네."],
            ["미지", "넌 대체 무슨 목적으로 우리를 쫓아오는 거야?"],
          ] as Line[])
        : ([
            ["미지", "하아…… 이번엔 정말 위험했어!"],
            ["아이비", "저렇게까지 강해졌는데도 또 덤벼들 줄이야."],
            ["미로", "이제 그만해. 대체 뭘 위해 이렇게까지 하는 거야?"],
          ] as Line[])),
      ["N.O.2.4.8", "………."],
      ["N.O.2.4.8", "현재 전투 체계의 결함 확인."],
      ["N.O.2.4.8", "최종 대응 프로토콜…… 검토 필요."],
      ["N.O.2.4.8", "일시 철수한다."],
      ["시스템", "N.O.2.4.8은 손상된 기체를 이끌고 모습을 감췄다."],
      ...(female
        ? ([
            ["미로", "최종 대응이라니…… 또 뭘 꾸미는 거지?"],
            ["핀", "이제 제발 그만 나타났으면 좋겠는데……."],
            ["미지", "아직 방심할 수 없겠어. 계속 가자."],
          ] as Line[])
        : ([
            ["아이비", "최종 대응 프로토콜……? 어째 불길한데."],
            ["미지", "설마 또 나타나는 건 아니겠지……?"],
            ["미로", "아직 끝나지 않았어. 다음엔 더 조심해야겠어."],
          ] as Line[])),
    ];
    en = [
      ["N.O.2.4.8", "...!?"],
      ["N.O.2.4.8", "Error... Result exceeds projected values..."],
      ["N.O.2.4.8", "Even in the second combat form... target suppression failed..."],
      ...(female
        ? ([
            ["Finn", "I thought my heart would stop!"],
            ["Miro", "It even transformed..."],
            ["Miji", "Why are you pursuing us?"],
          ] as Line[])
        : ([
            ["Miji", "That was really dangerous!"],
            ["Ivy", "It got so much stronger..."],
            ["Miro", "Stop this. Why go so far?"],
          ] as Line[])),
      ["N.O.2.4.8", "........."],
      ["N.O.2.4.8", "Current combat system deficiencies confirmed."],
      ["N.O.2.4.8", "Final response protocol... requires evaluation."],
      ["N.O.2.4.8", "Temporary withdrawal."],
      ["System", "N.O.2.4.8 vanished, carrying its damaged body away."],
      ...(female
        ? ([
            ["Miro", "Final response? What's it planning?"],
            ["Finn", "I hope it stops showing up..."],
            ["Miji", "Stay alert. Let's go."],
          ] as Line[])
        : ([
            ["Ivy", "Final response protocol...? Sounds ominous."],
            ["Miji", "Surely it won't appear again...?"],
            ["Miro", "This isn't over. Stay alert."],
          ] as Line[])),
    ];
  } else {
    ko = [
      ["M.F.O", "………!?"],
      ["M.F.O", "오류…… 예상 전투 결과와 불일치……."],
      ["M.F.O", "직접 교전에서도…… 제압 실패……."],
      ...(female
        ? ([
            ["핀", "으아…… 정말 강했어!"],
            ["미로", "로보키드랑은 비교도 안 되는데?"],
            ["미지", "이제 말해 줘. 왜 우리를 계속 방해하는 거야?"],
          ] as Line[])
        : ([
            ["미지", "하아…… 드디어 쓰러뜨렸어!"],
            ["아이비", "로보키드보다 훨씬 강했네. 대체 정체가 뭐야?"],
            ["미로", "이제 대답해. 왜 우리를 계속 공격하는 거지?"],
          ] as Line[])),
      ["M.F.O", "………."],
      ["M.F.O", "대상의 전투 능력…… 재평가 필요."],
      ["M.F.O", "현 단계에서는 임무 수행 불가능."],
      ["M.F.O", "전술 체계 재구축을 개시한다."],
      ...(female
        ? ([
            ["미로", "야, 잠깐! 아직 얘기 안 끝났어!"],
            ["핀", "또 가 버리는 거야……?"],
            ["미지", "다음에 만날 때는 더 위험해질지도 몰라."],
          ] as Line[])
        : ([
            ["아이비", "잠깐! 또 도망칠 생각이야!?"],
            ["미지", "저 녀석, 대체 무슨 목적이 있는 걸까……."],
            ["미로", "아직 끝난 게 아닌 것 같아. 조심하자."],
          ] as Line[])),
      ["시스템", "M.F.O는 불안정한 기계음을 남긴 채 모습을 감췄다."],
    ];
    en = [
      ["M.F.O", "...!?"],
      ["M.F.O", "Error... Result deviates from projections..."],
      ["M.F.O", "Even direct engagement... failed to suppress targets..."],
      ...(female
        ? ([
            ["Finn", "That was so strong!"],
            ["Miro", "Nothing like those Robokids."],
            ["Miji", "Tell us why you keep stopping us!"],
          ] as Line[])
        : ([
            ["Miji", "Phew... We finally beat it!"],
            ["Ivy", "Much stronger than a Robokid. What are you?"],
            ["Miro", "Tell us why you keep attacking us!"],
          ] as Line[])),
      ["M.F.O", "........."],
      ["M.F.O", "Reevaluation of target combat ability required."],
      ["M.F.O", "Mission cannot be completed at this stage."],
      ["M.F.O", "Initiating tactical system reconstruction."],
      ...(female
        ? ([
            ["Miro", "Hey, wait! We're not finished!"],
            ["Finn", "It's leaving again...?"],
            ["Miji", "It may be even more dangerous next time."],
          ] as Line[])
        : ([
            ["Ivy", "Wait! Running away again!?"],
            ["Miji", "What is it trying to do...?"],
            ["Miro", "I don't think this is over. Stay alert."],
          ] as Line[])),
      ["System", "M.F.O vanished, leaving an unstable mechanical noise behind."],
    ];
  }

  const lines = korean ? ko : en;
  const portraitKey = wave === 145 || wave === 195 ? "theother_mno248_portrait" : "theother_mfo_portrait";
  let portrait: Phaser.GameObjects.Image | undefined;
  const finish = (): void => {
    portrait?.destroy();
    globalScene.hideFieldOverlay(250).then(onComplete);
  };
  const advance = (index: number): void => {
    if (index >= lines.length) {
      finish();
      return;
    }
    const [speaker, message] = lines[index];
    if ((speaker === "피아나" || speaker === "Zinnia") && portrait) {
      portrait.setVisible(false);
    }
    globalScene.ui.showDialogue(message, speaker, null, () => advance(index + 1));
  };
  globalScene.showFieldOverlay(500).then(() => {
    if (globalScene.textures.exists(portraitKey)) {
      portrait = globalScene.add.image(globalScene.scaledCanvas.width * 0.71, -104, portraitKey);
      portrait.setOrigin(0.5);
      portrait.setScale(1.3);
      globalScene.fieldUI.add(portrait);
    }
    advance(0);
  });
}

export class TrainerVictoryPhase extends BattlePhase {
  public readonly phaseName = "TrainerVictoryPhase";

  /** 디 아더 보스전 공통 대사를 실행하고 정상적으로 다음 페이즈로 복귀합니다. */
  private showTheOtherMfoVictoryStory(wave: number): void {
    showTheOtherMfoVictoryStory(wave, () => this.end());
  }

  /** 어나더: 녹색신사 승리 대화와 네크로즈마의 독립적인 조사 장면. */
  private showAnotherGreenGentlemanVictoryStory(wave: number): void {
    type Line = [speaker: string, message: string];
    const female = globalScene.gameData.gender === PlayerGender.FEMALE;
    const ko: Record<number, Line[]> = {
      8: [
        ["녹색신사", "허허! 첫 만남부터 이렇게 즐거운 승부라니, 아주 훌륭하군요!"],
        ["바닐라", "이겼는데도 이렇게 웃으시다니…… 정말 신기한 분이세요."],
        ["녹색신사", "승패에만 매달리면 재미있는 걸 놓치기 쉽지요. 허허!"],
        ["달스", "당신은 이 지역의 주민입니까? 복장이 낯설군요."],
        ["녹색신사", "글쎄요, 길을 즐기는 나그네라고만 해 두지요."],
        ["미지", "그런데 왜 하필 우리와 싸우신 거예요?"],
        ["녹색신사", "그건 여러분이 참 흥미로운 여행자들이기 때문입니다. 또 뵙지요!"],
        ["시스템", "녹색신사는 모자를 들어 인사하고 유유히 사라졌다."],
        ["아마모", "신기하다! 정말 우리를 기다리고 있었던 것 같기도 해."],
      ],
      25: [
        ["녹색신사", "허허! 다시 만났군요. 여러분, 그새 제법 강해지셨습니다!"],
        ["피아나", "아하하! 꽤 보는 눈이 있네? 우리도 그냥 놀고 있었던 건 아니거든!"],
        ["미로", "그런데 정말 우연히 또 만난 걸까요?"],
        ["녹색신사", "우연과 인연은 때때로 구별하기 어렵지 않겠습니까?"],
        ["미린", "저 아저씨, 대답을 빙빙 돌리는 데에는 선수네."],
        ["녹색신사", "허허! 정답을 서둘러 알려 드리면 재미가 없지요."],
        ["시스템", "신사는 태연히 웃고는 다음 길로 떠났다."],
        ["바닐라", "이상한 분이지만…… 당장 우리를 해칠 생각은 없어 보여요."],
      ],
      55: [
        ["녹색신사", "허허! 또 한 수 배웠습니다. 여러 분이 함께 움직이는 모습이 참 인상적이군요."],
        ["시오니라", "저희는 울트라홀과 이곳의 불안정한 현상도 함께 조사하고 있습니다."],
        ["녹색신사", "오호, 그렇습니까? 이야기가 점점 흥미로워지는군요."],
        ["아이비", "당신도 이 이상한 현상에 대해 아는 게 있어?"],
        ["녹색신사", "허허, 아는 것보다 모르는 것이 훨씬 많답니다."],
        ["달스", "그 말에는 대답을 피하는 의도가 느껴집니다."],
        ["녹색신사", "너무 걱정하지 마십시오. 여러분의 다음 발걸음을 기대하겠습니다."],
        ["시스템", "신사가 떠난 뒤, 멀리 떨어진 차원의 틈에서 미세한 빛이 일렁였다."],
        ["네크로즈마", "……또 다른 공간에서도 같은 뒤틀림이 발생했다."],
        ["네크로즈마", "원인은 아직 불명. 우선 이 현상의 흔적부터 추적해야겠군."],
      ],
      95: [
        ["녹색신사", "오호! 제 예상보다 훨씬 멀리 오셨군요. 허허, 대단합니다!"],
        ["아마모", "우리도 열심히 했지! 그런데 이 길은 정말 끝이 있는 걸까?"],
        ["녹색신사", "끝이 있기에 다음 이야기가 시작되는 법이지요."],
        ["핀", "또 수수께끼야? 우리는 지금도 알아내야 할 게 많다고!"],
        ["피아나", "후후, 그래도 말은 재미있게 하잖아?"],
        ["녹색신사", "허허! 그리 말씀해 주시니 영광입니다."],
        ["시스템", "신사는 가볍게 고개를 숙이고 모습을 감췄다."],
        ["미린", "아무래도 저 사람은 우리가 어디로 가는지 계속 알고 있는 것 같아."],
      ],
      145: [
        ["녹색신사", "허허! 이번엔 제 포켓몬 한 마리를 더 소개하게 되었군요."],
        ["미로", "지난번보다 강해지셨어요. 설마 다음에도 더 늘어나나요?"],
        ["녹색신사", "그건 여러분이 다음에 얼마나 성장하느냐에 달렸겠지요!"],
        ["시오니라", "흥미로운 전력 증강 방식이군. 상대의 성장을 기준으로 조정한다는 건가."],
        ["녹색신사", "허허, 그저 좋은 승부에 걸맞은 예의를 갖추는 것뿐입니다."],
        ["바닐라", "그래도 저희는 지지 않을 거예요."],
        ["녹색신사", "그 말씀을 기다렸습니다. 다음에 뵙지요."],
        ["시스템", "한편, 그들이 떠난 뒤 얼마 지나지 않아 주변 공간에 다시 기묘한 파문이 번졌다."],
        ["네크로즈마", "……이 왜곡. 조금 전 저들이 머물렀던 지점과 겹치는군."],
        ["네크로즈마", "우연인가? 아직 판단할 근거가 부족하다. 더 관찰해야겠어."],
      ],
      185: [
        ["녹색신사", "허허. 같은 길을 걸어도 각자가 보는 풍경은 다른 법이지요."],
        ["미린", "그 말, 좀 알 것 같아. 우리는 같은 걸 보고도 해석이 다르니까."],
        ["달스", "그 차이를 확인하는 것이 조사입니다. 단정은 금물이죠."],
        ["녹색신사", "오호! 아주 좋은 말씀입니다."],
        ["미지", "그럼 우리도 계속 직접 확인하면 되겠죠?"],
        ["녹색신사", "물론입니다. 누가 대신 내린 결론보다 직접 얻은 답이 소중한 법이지요. 허허."],
        ["피아나", "이 아저씨, 종종 맞는 소리를 해서 더 수상하단 말이야."],
        ["시스템", "녹색신사는 웃음만 남기고 길을 비켜주었다."],
      ],
      245: [
        ["녹색신사", "허허! 이제야 제 동료 여섯 마리를 모두 소개해 드릴 수 있겠군요."],
        ["피아나", "아하하! 아주 제대로 나왔네? 이런 승부라면 나도 신나지!"],
        ["핀", "여섯 마리나 상대했는데도 여전히 여유롭네……."],
        ["녹색신사", "여러분의 실력을 믿기에 저도 최선을 다한 것이지요."],
        ["아마모", "그런데 우린 왜 자꾸 만나는 걸까? 분명 서로 가는 길이 달랐는데."],
        ["녹색신사", "그것이야말로 여행의 묘미 아니겠습니까? 허허."],
        ["시스템", "신사가 떠난 직후, 보이지 않는 차원의 경계 너머에서 또 다른 시선이 일행을 쫓았다."],
        ["네크로즈마", "……이들은 몇 차례나 왜곡의 주변에서 발견되었다."],
        ["네크로즈마", "현상을 일으키는 자들인지, 현상을 따라 이동하는 자들인지…… 아직은 알 수 없다."],
      ],
      305: [
        ["녹색신사", "허허…… 놀랍습니다. 여러분의 호흡에는 이제 빈틈이 없군요."],
        ["바닐라", "모두가 서로 도와줬으니까요. 혼자였다면 여기까지 못 왔을 거예요."],
        ["시오니라", "다만 현상의 발생 빈도도 높아지고 있다. 계속 경계해야 한다."],
        ["녹색신사", "허허, 걱정과 호기심은 언제나 가까운 법이지요."],
        ["아이비", "정말 우리한테 하고 싶은 말이 있는 거 아니야?"],
        ["녹색신사", "아직은 여러분의 이야기를 듣는 편이 더 즐겁군요."],
        ["시스템", "녹색신사는 말없이 웃고는 길을 떠났다."],
        ["시스템", "그 무렵, 네크로즈마는 다른 차원에서도 비슷한 흔적을 발견했다."],
        ["네크로즈마", "발생 지점은 서로 떨어져 있다…… 그런데 저 일행의 이동 경로와도 닮았다."],
        ["네크로즈마", "이상하군. 일행과 직접 확인해 볼 필요가 있을지도 모르겠다."],
      ],
      355: [
        ["녹색신사", "허허. 참으로 먼 곳까지 오셨습니다. 놀라운 여정이군요."],
        ["달스", "우리는 이곳에서 발생하는 이상 현상의 근원을 반드시 찾아낼 겁니다."],
        ["녹색신사", "그 결심이 훌륭하군요. 다만 눈앞의 모습이 전부는 아닐 수도 있지요."],
        ["미로", "그 말씀은 누군가를 의심하라는 뜻인가요?"],
        ["녹색신사", "허허! 누구의 답도 그대로 믿기보다는 직접 판단하시라는 뜻입니다."],
        ["미린", "역시 뭔가 알고 있다니까."],
        ["녹색신사", "여러분이 무엇을 발견할지 저도 무척 궁금합니다."],
        ["시스템", "신사가 떠난 뒤, 네크로즈마는 오래전 자신이 발견한 기묘한 차원의 기록을 다시 살폈다."],
        ["네크로즈마", "그곳도 이 현상과 닮은 흔적이 있었지……."],
        ["네크로즈마", "저 일행과 관계가 있는지, 그 차원에서 확인해 보겠다."],
      ],
      395: [
        ["녹색신사", "허허…… 결국 여기까지 오셨군요. 마지막 승부까지 참으로 즐거웠습니다."],
        ["피아나", "아하하! 그렇게 말하니 나도 기분은 좋네. 하지만 슬슬 정체를 밝혀도 되잖아?"],
        ["녹색신사", "저는 그저 여러분의 여정을 흥미롭게 지켜본 신사일 뿐입니다."],
        ["시오니라", "앞으로 일어날 일에 관해 알고 있다면 알려 주십시오."],
        ["녹색신사", "허허. 모든 것을 미리 말씀드리면 여러분이 직접 찾을 답이 사라지지 않겠습니까?"],
        ["아마모", "그럼 마지막까지 우리 눈으로 확인해 볼게!"],
        ["바닐라", "어떤 일이 생기더라도 함께라면 해낼 수 있을 거예요."],
        ["녹색신사", "허허, 바로 그런 대답을 기다렸답니다. 부디 앞길에서 보고 들은 것을 스스로 판단하시길."],
        ["시스템", "녹색신사는 정중하게 인사를 올리고, 누구보다 느긋하게 길을 열어주었다."],
        ["시스템", "그보다 먼 곳에서 네크로즈마가 일행을 향해 움직이기 시작했다."],
        ["네크로즈마", "……마침내 확인할 때가 왔다. 이 현상과 그들의 관계를 직접 묻겠다."],
      ],
    };
    const en: Record<number, Line[]> = {
      8: [
        ["Gentleman in Green", "Ho ho! Such a delightful first battle!"],
        ["Vanilla", "You are smiling even though you lost... How unusual."],
        ["Gentleman in Green", "One misses so much by caring only about winning!"],
        ["Dulse", "Are you from this region? Your clothes are unfamiliar."],
        ["Gentleman in Green", "Let us say I am merely a traveler enjoying the road."],
        ["Miji", "Then why did you choose to battle us?"],
        ["Gentleman in Green", "Because you are remarkably interesting travelers. Until next time!"],
        ["System", "He tipped his hat and strolled away."],
        ["Zossie", "It's almost like he was waiting for us!"],
      ],
      25: [
        ["Gentleman in Green", "Ho ho! We meet again. You have grown stronger!"],
        ["Zinnia", "Ahaha! You have a good eye! We have been working hard!"],
        ["Miro", "But was this meeting really a coincidence?"],
        ["Gentleman in Green", "Coincidence and destiny are not always easy to tell apart."],
        ["Soliera", "That man really knows how to dodge a question."],
        ["Gentleman in Green", "Ho ho! Giving away every answer would spoil the fun."],
        ["System", "He laughed calmly and headed down the road."],
        ["Vanilla", "He is strange... but he does not seem intent on hurting us."],
      ],
      55: [
        ["Gentleman in Green", "Ho ho! I have learned much. You work wonderfully as a team."],
        ["Phyco", "We are also investigating the Ultra Wormholes and the disturbances here."],
        ["Gentleman in Green", "Oh? The story grows more intriguing by the moment."],
        ["Ivy", "Do you know anything about these strange events?"],
        ["Gentleman in Green", "Ho ho, there is much more I do not know than I do."],
        ["Dulse", "You seem determined to avoid answering."],
        ["Gentleman in Green", "Do not worry too much. I await your next steps."],
        ["System", "After he left, a faint light flickered in a distant dimensional rift."],
        ["Necrozma", "...The same distortion has appeared in another place."],
        ["Necrozma", "Its cause is unknown. I must trace these disturbances."],
      ],
      95: [
        ["Gentleman in Green", "Oh! You have come much farther than I expected!"],
        ["Zossie", "We worked hard! But does this road ever end?"],
        ["Gentleman in Green", "An ending is only the start of another story."],
        ["Finn", "Another riddle? We already have enough mysteries!"],
        ["Zinnia", "Heh, at least he makes them entertaining."],
        ["Gentleman in Green", "Ho ho! I take that as a compliment."],
        ["System", "He bowed politely and vanished."],
        ["Soliera", "He seems to know where we are heading."],
      ],
      145: [
        ["Gentleman in Green", "Ho ho! This time I brought another Pokémon to introduce."],
        ["Miro", "You are even stronger! Will your team grow again?"],
        ["Gentleman in Green", "That depends on how much stronger you become!"],
        ["Phyco", "Interesting. You match your strength to your opponent."],
        ["Gentleman in Green", "Ho ho, merely a courtesy in a fine contest."],
        ["Vanilla", "We will not lose next time either."],
        ["Gentleman in Green", "Exactly what I hoped to hear. Until then!"],
        ["System", "Soon after the group left, a strange ripple spread through space."],
        ["Necrozma", "...This distortion overlaps with where they stood."],
        ["Necrozma", "Coincidence? There is not enough evidence. I must watch."],
      ],
      185: [
        ["Gentleman in Green", "Ho ho. People can walk the same road and see different sights."],
        ["Soliera", "I see your point. We often interpret the same things differently."],
        ["Dulse", "That is why we investigate rather than assume."],
        ["Gentleman in Green", "Oh! Very well said."],
        ["Miji", "Then we must keep looking for ourselves?"],
        ["Gentleman in Green", "Indeed. Answers you find yourself matter most."],
        ["Zinnia", "That gentleman is even more suspicious when he makes sense!"],
        ["System", "He chuckled and stepped out of their way."],
      ],
      245: [
        ["Gentleman in Green", "Ho ho! At last, you may meet my whole team of six."],
        ["Zinnia", "Ahaha! Now that is a proper challenge!"],
        ["Finn", "Six Pokémon... and he still looks relaxed."],
        ["Gentleman in Green", "Your skill deserves my best effort."],
        ["Zossie", "But why do our paths keep crossing?"],
        ["Gentleman in Green", "That is the joy of a journey, is it not? Ho ho!"],
        ["System", "As he departed, an unseen gaze followed the group from across dimensions."],
        ["Necrozma", "...They have been near several of the disturbances."],
        ["Necrozma", "Do they cause them, or follow them? I cannot tell yet."],
      ],
      305: [
        ["Gentleman in Green", "Ho ho... Remarkable teamwork!"],
        ["Vanilla", "Everyone helped each other. We could not have come this far alone."],
        ["Phyco", "Yet the disturbances are becoming more frequent. Stay alert."],
        ["Gentleman in Green", "Ho ho, curiosity and concern are close companions."],
        ["Ivy", "Are you sure there is nothing you wish to tell us?"],
        ["Gentleman in Green", "For now I would rather hear your story."],
        ["System", "He smiled and took his leave."],
        ["System", "Elsewhere, Necrozma found similar traces in another dimension."],
        ["Necrozma", "The sites are far apart... yet resemble their path."],
        ["Necrozma", "Perhaps I must confront them directly."],
      ],
      355: [
        ["Gentleman in Green", "Ho ho. What an extraordinary journey."],
        ["Dulse", "We will find the source of these distortions."],
        ["Gentleman in Green", "Admirable. But appearances may not tell the full story."],
        ["Miro", "Are you telling us to suspect someone?"],
        ["Gentleman in Green", "Ho ho! Only to judge matters for yourselves."],
        ["Soliera", "I knew you were hiding something."],
        ["Gentleman in Green", "I cannot wait to see what you discover."],
        ["System", "After he left, Necrozma studied records of a strange dimension it had found."],
        ["Necrozma", "That place had shown similar signs..."],
        ["Necrozma", "I will check whether these travelers are connected to it."],
      ],
      395: [
        ["Gentleman in Green", "Ho ho... You have come so far. A truly splendid final match!"],
        ["Zinnia", "Ahaha! Then surely you can finally tell us who you are?"],
        ["Gentleman in Green", "Only a gentleman who has enjoyed watching your journey."],
        ["Phyco", "If you know what lies ahead, please tell us."],
        ["Gentleman in Green", "Ho ho. That would rob you of answers worth discovering."],
        ["Zossie", "Then we will find out with our own eyes!"],
        ["Vanilla", "Whatever happens, we can face it together."],
        ["Gentleman in Green", "Ho ho! That is the answer I hoped for. Judge what you see for yourselves."],
        ["System", "He bowed and leisurely stepped aside."],
        ["System", "Far away, Necrozma began moving toward the group."],
        ["Necrozma", "...It is time to ask them directly about these distortions."],
      ],
    };

    const korean = (i18next.resolvedLanguage ?? i18next.language ?? "ko").startsWith("ko");
    // 일행의 동반자는 주인공 성별에 따라 아이비(남성 주인공) / 핀(여성 주인공)입니다.
    // 네크로즈마의 대사는 일행에게 들리지 않는 별도 시점 장면입니다.
    const lines = (korean ? ko : en)[wave]?.map(([speaker, message]): Line => {
      if (female && speaker === "아이비") return ["핀", message];
      if (!female && speaker === "핀") return ["아이비", message];
      if (female && speaker === "Ivy") return ["Finn", message];
      if (!female && speaker === "Finn") return ["Ivy", message];
      return [speaker, message];
    });
    if (!lines?.length) {
      this.end();
      return;
    }

    const advance = (index: number): void => {
      if (index >= lines.length) {
        this.end();
        return;
      }
      const [speaker, message] = lines[index];
      globalScene.ui.showDialogue(message, speaker, null, () => advance(index + 1));
    };
    advance(0);
  }

  /** 디 아더 245층: 첫 피아나전 승리 후. 기존 트레이너 보상 처리는 유지합니다. */
  private showTheOtherZinnia245VictoryStory(): void {
    const female = globalScene.gameData.gender === PlayerGender.FEMALE;
    const korean = (i18next.resolvedLanguage ?? i18next.language ?? "ko").startsWith("ko");
    type Line = [string, string];
    const ko: Line[] = [
      ["피아나", "아하하! 대단한데? 생각했던 것보다 훨씬 강하잖아!"],
      ...(female
        ? ([
            ["핀", "후우…… 꽤 강한 사람이었어!"],
            ["미로", "이제 질문에 답해 줄 차례야."],
            ["미지", "혹시 초코라는 나옹에 대해 아는 게 있어?"],
          ] as Line[])
        : ([
            ["미지", "후우…… 정말 강했어!"],
            ["아이비", "그러니까 우리 질문에 대답해 줘."],
            ["미로", "초코라는 나옹에 대해 아는 게 있어?"],
          ] as Line[])),
      ["피아나", "초코라…… 이름까지 있는 나옹을 찾고 있구나."],
      ["피아나", "미안하지만 지금은 확실하게 해 줄 말이 없어."],
      ...(female
        ? ([["미지", "그럼 왜 우리 앞에 나타난 거야?"]] as Line[])
        : ([["미로", "그럼 왜 우리를 막아선 거야?"]] as Line[])),
      ["피아나", "말했잖아. 너희 실력이 궁금했다고!"],
      ["피아나", "아무튼 오늘 승부, 정말 즐거웠어. 다음에 또 만나면 좋겠네."],
      ["시스템", "피아나는 장난스러운 미소를 남기고 길 너머로 사라졌다."],
      ...(female
        ? ([
            ["핀", "정말 이상한 사람이네……."],
            ["미로", "뭔가 숨기는 것 같지만, 지금은 알 방법이 없겠어."],
            ["미지", "계속 가자. 초코를 찾는 게 먼저야."],
          ] as Line[])
        : ([
            ["미지", "정말 이상한 사람이었어……."],
            ["아이비", "뭔가 아는 것처럼 굴었는데 말이지."],
            ["미로", "계속 가자. 초코를 찾는 게 먼저야."],
          ] as Line[])),
    ];
    const en: Line[] = [
      ["Zinnia", "Ahaha! You're even stronger than I expected!"],
      ...(female
        ? ([
            ["Finn", "Whew... She was strong!"],
            ["Miro", "Now answer our questions."],
            ["Miji", "Do you know a Meowth named Choco?"],
          ] as Line[])
        : ([
            ["Miji", "Whew... That was tough!"],
            ["Ivy", "Now it's your turn to answer."],
            ["Miro", "Do you know a Meowth named Choco?"],
          ] as Line[])),
      ["Zinnia", "Choco... So you're looking for a Meowth with a name."],
      ["Zinnia", "Sorry, but I can't tell you anything for certain right now."],
      ...(female
        ? ([["Miji", "Then why did you approach us?"]] as Line[])
        : ([["Miro", "Then why did you stop us?"]] as Line[])),
      ["Zinnia", "I told you! I wanted to see how strong you are!"],
      ["Zinnia", "That was fun. Hope we meet again!"],
      ["System", "Zinnia left with a mischievous smile."],
      ...(female
        ? ([
            ["Finn", "What a strange person..."],
            ["Miro", "She's hiding something."],
            ["Miji", "Let's keep looking for Choco."],
          ] as Line[])
        : ([
            ["Miji", "What a strange person..."],
            ["Ivy", "She acted like she knew something."],
            ["Miro", "Let's keep looking for Choco."],
          ] as Line[])),
    ];
    const lines = korean ? ko : en;
    const advance = (index: number): void => {
      if (index >= lines.length) {
        this.end();
        return;
      }
      const [speaker, message] = lines[index];
      globalScene.ui.showDialogue(message, speaker, null, () => advance(index + 1));
    };
    advance(0);
  }

  /** 디 아더 295층: 피아나 재대결 승리 후, 300층으로 이어지는 복선. */
  private showTheOtherZinnia295VictoryStory(): void {
    const female = globalScene.gameData.gender === PlayerGender.FEMALE;
    const korean = (i18next.resolvedLanguage ?? i18next.language ?? "ko").startsWith("ko");
    type Line = [string, string];
    const ko: Line[] = [
      ["피아나", "하하……! 정말 대단해. 이번엔 진심이었는데도 졌네."],
      ...(female
        ? ([
            ["핀", "하아…… 나, 다리가 풀릴 뻔했어……."],
            ["미로", "지난번보다 훨씬 강했어."],
            ["미지", "이제 초코에 대해 말해 줄 수 있어?"],
          ] as Line[])
        : ([
            ["미지", "하아…… 이번엔 정말 힘들었어!"],
            ["아이비", "지난번과는 차원이 달랐어."],
            ["미로", "이제 초코에 대해 말해 줄 수 있어?"],
          ] as Line[])),
      ["피아나", "……너희라면 끝까지 갈 수 있을지도 모르겠네."],
      ["피아나", "하지만 내가 대신 답을 정해 줄 순 없어."],
      ["피아나", "이 길의 끝에서 무얼 보든, 스스로 판단해. 그게 너희가 여기까지 온 이유잖아?"],
      ...(female
        ? ([
            ["미로", "끝에 뭔가 있다는 뜻이야?"],
            ["핀", "왜 자꾸 수수께끼처럼 말하는 거야?"],
            ["미지", "좋아. 직접 확인할게."],
          ] as Line[])
        : ([
            ["아이비", "이 길 끝에 뭔가 기다리고 있다는 거야?"],
            ["미지", "정말 끝까지 알쏭달쏭한 사람이네……."],
            ["미로", "좋아. 직접 확인할게."],
          ] as Line[])),
      ["피아나", "후후, 그 대답이 듣고 싶었어."],
      ["피아나", "그럼…… 마지막에 다시 만나자. 이번엔 진짜 마지막이야."],
      ["시스템", "피아나는 의미심장한 미소를 지으며 앞서 길을 떠났다."],
      ...(female
        ? ([
            ["미지", "마지막이라고……?"],
            ["미로", "일단 앞으로 가 보자."],
            ["핀", "초코를 찾을 때까지 멈출 순 없으니까!"],
          ] as Line[])
        : ([
            ["미로", "마지막이라니…… 무슨 뜻일까?"],
            ["아이비", "가 보면 알겠지."],
            ["미지", "좋아! 초코를 찾으러 가자!"],
          ] as Line[])),
    ];
    const en: Line[] = [
      ["Zinnia", "Haha... Amazing. I gave it everything and still lost."],
      ...(female
        ? ([
            ["Finn", "My legs are shaking..."],
            ["Miro", "You were so much stronger than last time."],
            ["Miji", "Will you tell us about Choco now?"],
          ] as Line[])
        : ([
            ["Miji", "That was exhausting!"],
            ["Ivy", "A whole different level from last time."],
            ["Miro", "Will you tell us about Choco now?"],
          ] as Line[])),
      ["Zinnia", "...Maybe you really can make it to the end."],
      ["Zinnia", "But I can't decide the answers for you."],
      ["Zinnia", "Whatever you find at the end, decide what it means for yourselves."],
      ...(female
        ? ([
            ["Miro", "So there's something waiting for us?"],
            ["Finn", "Why speak in riddles?"],
            ["Miji", "Fine. We'll see for ourselves."],
          ] as Line[])
        : ([
            ["Ivy", "Something's waiting at the end?"],
            ["Miji", "She's as mysterious as ever..."],
            ["Miro", "Fine. We'll see for ourselves."],
          ] as Line[])),
      ["Zinnia", "Hehe, that's what I wanted to hear."],
      ["Zinnia", "Then let's meet one last time. The next one will be the last."],
      ["System", "Zinnia walked ahead, smiling mysteriously."],
      ...(female
        ? ([
            ["Miji", "One last time...?"],
            ["Miro", "Let's keep going."],
            ["Finn", "We won't stop until we find Choco!"],
          ] as Line[])
        : ([
            ["Miro", "What does she mean, last time?"],
            ["Ivy", "We'll find out."],
            ["Miji", "Let's find Choco!"],
          ] as Line[])),
    ];
    const lines = korean ? ko : en;
    const advance = (index: number): void => {
      if (index >= lines.length) {
        this.end();
        return;
      }
      const [speaker, message] = lines[index];
      globalScene.ui.showDialogue(message, speaker, null, () => advance(index + 1));
    };
    advance(0);
  }

  /** 디 아더 300층: 피아나전 직후의 이야기. 실제 레쿠쟈 교전은 추가 페이즈 연결 필요. */
  private showTheOtherZinnia300VictoryStory(): void {
    const female = globalScene.gameData.gender === PlayerGender.FEMALE;
    const korean = (i18next.resolvedLanguage ?? i18next.language ?? "ko").startsWith("ko");
    type Line = [string, string];
    const ko: Line[] = [
      ["피아나", "하하……! 역시 너희라면 해낼 줄 알았어."],
      ...(female
        ? ([
            ["핀", "드디어 이겼다……!"],
            ["미로", "이제 초코에 관한 이야기를 들을 수 있겠지?"],
            ["미지", "피아나, 약속 지켜 줘."],
          ] as Line[])
        : ([
            ["미지", "하아…… 드디어 이겼어!"],
            ["아이비", "이번엔 정말 마지막 승부였겠지?"],
            ["미로", "피아나, 이제 약속대로 알려 줘."],
          ] as Line[])),
      ["피아나", "그래. 너희는 끝까지 포기하지 않았어."],
      ["피아나", "하지만…… 아직 마지막 시험이 하나 남아 있어."],
      ["시스템", "갑자기 머리 위로 거센 바람이 휘몰아쳤다!"],
      ...(female
        ? ([
            ["핀", "뭐, 뭐야!?"],
            ["미지", "저 위에서 뭔가 내려오고 있어!"],
          ] as Line[])
        : ([
            ["미지", "꺄악! 갑자기 바람이!?"],
            ["미로", "위험해! 모두 뒤로 물러나!"],
          ] as Line[])),
      ["피아나", "이제부터는…… 하늘의 수호자와 마주할 차례야."],
      ["시스템", "거대한 용의 그림자가 하늘을 가로질렀다……!"],
    ];
    const en: Line[] = [
      ["Zinnia", "Haha... I knew you could do it."],
      ...(female
        ? ([
            ["Finn", "We won!"],
            ["Miro", "Now tell us about Choco."],
            ["Miji", "Keep your promise, Zinnia."],
          ] as Line[])
        : ([
            ["Miji", "We won!"],
            ["Ivy", "Surely that was the last battle?"],
            ["Miro", "You promised to tell us."],
          ] as Line[])),
      ["Zinnia", "Yes. You never gave up."],
      ["Zinnia", "But there is one final trial."],
      ["System", "A fierce gale suddenly swept through the sky!"],
      ...(female
        ? ([
            ["Finn", "What's that!?"],
            ["Miji", "Something's coming down!"],
          ] as Line[])
        : ([
            ["Miji", "What's with this wind!?"],
            ["Miro", "Get back, everyone!"],
          ] as Line[])),
      ["Zinnia", "Now it's time to face the guardian of the skies."],
      ["System", "The shadow of a gigantic dragon crossed the heavens..."],
    ];
    const lines = korean ? ko : en;
    const advance = (index: number): void => {
      if (index >= lines.length) {
        // 디 아더 300층: 피아나가 퇴장한 뒤 레쿠쟈전으로 전환한다.
        // 트레이너 오브젝트는 다음 전투에서 재사용하지 않으므로 화면에서만 숨긴다.
        const trainer = globalScene.currentBattle?.trainer;
        if (!trainer || !trainer.active) {
          this.end();
          return;
        }

        globalScene.tweens.add({
          targets: trainer,
          x: trainer.x + 300,
          duration: 650,
          ease: "Sine.easeIn",
          onComplete: () => {
            trainer.setVisible(false);
            console.log("[THEOTHER_300_ZINNIA_EXIT]");
            this.end();
          },
        });
        return;
      }
      const [speaker, message] = lines[index];
      globalScene.ui.showDialogue(message, speaker, null, () => advance(index + 1));
    };
    advance(0);
  }

  start() {
    console.log("[TrainerVictoryPhase] START");

    const trainer = globalScene.currentBattle.trainer;
    if (!trainer) {
      console.warn("[TrainerVictoryPhase] trainer is null -> end()");
      this.end();
      return;
    }

    globalScene.disableMenu = true;

    globalScene.playBgm(trainer.config.victoryBgm);

    // 트레이너전 골드 배수는 trainer-config.ts의 moneyMultiplier를 사용합니다.
    globalScene.phaseManager.unshiftNew("MoneyRewardPhase", trainer.config.moneyMultiplier);

    const baseRp = trainer.config.isBoss ? 500 : 150;
    const multiplier = trainer.config.moneyMultiplier ?? 1;
    const waveBonus = Math.floor(globalScene.currentBattle.waveIndex / 10) * 500;

    const gainedRp = Math.floor(baseRp * multiplier + waveBonus);

    globalScene.gameData.addRoguePoints(gainedRp);

    console.log("[TRAINER_VICTORY_RP]", {
      trainerType: TrainerType[trainer.config.trainerType],
      isBoss: trainer.config.isBoss,
      moneyMultiplier: trainer.config.moneyMultiplier,
      waveIndex: globalScene.currentBattle.waveIndex,
      gainedRp,
    });

    const modifierRewardFuncs = trainer.config.modifierRewardFuncs ?? [];
    console.log("[TrainerVictoryPhase] modifierRewardFuncs count =", modifierRewardFuncs.length);

    for (const [i, modifierRewardFunc] of modifierRewardFuncs.entries()) {
      console.log(`[TrainerVictoryPhase] enqueue ModifierRewardPhase #${i}`);
      globalScene.phaseManager.unshiftNew("ModifierRewardPhase", modifierRewardFunc);
    }

    const trainerType = trainer.config.trainerType;

    console.log("[TrainerVictoryPhase] trainerType =", TrainerType[trainerType]);
    console.log("[TrainerVictoryPhase] isBoss =", trainer?.config.isBoss);

    if (vouchers.hasOwnProperty(TrainerType[trainerType])) {
      const voucher = vouchers[TrainerType[trainerType]];
      console.log("[TrainerVictoryPhase] voucher entry found:", voucher);

      const valid = globalScene.validateVoucher(voucher);
      console.log("[TrainerVictoryPhase] voucher valid =", valid);

      if (!valid && trainer?.config.isBoss) {
        const upgraded = timedEventManager.getUpgradeUnlockedVouchers();
        console.log("[TrainerVictoryPhase] grant voucher | upgraded =", upgraded);

        const voucherType = voucher.voucherType;
        const reward = upgraded
          ? [
              modifierTypes.VOUCHER_PLUS,
              modifierTypes.VOUCHER_PLUS,
              modifierTypes.VOUCHER_PLUS,
              modifierTypes.VOUCHER_PREMIUM,
            ][voucherType]
          : [modifierTypes.VOUCHER, modifierTypes.VOUCHER, modifierTypes.VOUCHER_PLUS, modifierTypes.VOUCHER_PREMIUM][
              voucherType
            ];

        console.log("[TrainerVictoryPhase] enqueue voucher reward =", reward);

        globalScene.phaseManager.unshiftNew("ModifierRewardPhase", reward);
      }
    }

    // 🛰️ Achievement check
    if (
      globalScene.arena.biomeType === BiomeId.SPACE
      && (trainerType === TrainerType.BREEDER || trainerType === TrainerType.EXPERT_POKEMON_BREEDER)
    ) {
      console.log("[TrainerVictoryPhase] Achv: BREEDERS_IN_SPACE");
      globalScene.validateAchv(achvs.BREEDERS_IN_SPACE);
    }

    // 어나더 전용 녹색신사 승리 후 스토리. 보상 큐잉을 끝낸 뒤 대사를 재생합니다.
    // 트레이너 종류까지 확인하여 다른 모드/다른 트레이너에 영향이 없게 합니다.
    if (
      globalScene.gameMode.modeId === GameModes.ANOTHER
      && trainerType === TrainerType.GREEN_GENTLEMAN
      && [8, 25, 55, 95, 145, 185, 245, 305, 355, 395].includes(globalScene.currentBattle.waveIndex)
    ) {
      this.showEnemyTrainer();
      this.showAnotherGreenGentlemanVictoryStory(globalScene.currentBattle.waveIndex);
      return;
    }

    // 300층 피아나전 후속 컷신. 이 대화만으로 레쿠쟈전이 시작되는 것은 아닙니다.
    if (
      globalScene.gameMode.modeId === GameModes.THEOTHER
      && globalScene.currentBattle.waveIndex === 300
      && trainerType === TrainerType.ZINNIA
    ) {
      this.showEnemyTrainer();
      this.showTheOtherZinnia300VictoryStory();
      return;
    }

    // 295층 피아나 재대결. 트레이너 보상 큐잉 완료 후 전용 대사 출력.
    if (
      globalScene.gameMode.modeId === GameModes.THEOTHER
      && globalScene.currentBattle.waveIndex === 295
      && trainerType === TrainerType.ZINNIA
    ) {
      this.showEnemyTrainer();
      this.showTheOtherZinnia295VictoryStory();
      return;
    }

    // 피아나 첫 대결. 기존 보상 큐잉 후 전용 승리 대사를 재생합니다.
    if (
      globalScene.gameMode.modeId === GameModes.THEOTHER
      && globalScene.currentBattle.waveIndex === 245
      && trainerType === TrainerType.ZINNIA
    ) {
      this.showEnemyTrainer();
      this.showTheOtherZinnia245VictoryStory();
      return;
    }

    // 디 아더 고정 M.F.O전 승리 컷신. 일반 트레이너 승리 대사보다 우선합니다.
    // 기존 보상 큐잉은 위에서 완료됐으므로 손실 없이 이어집니다.
    const wave = globalScene.currentBattle.waveIndex;
    if (
      globalScene.gameMode.modeId === GameModes.THEOTHER
      && (wave === 25 || wave === 55 || wave === 95 || wave === 145 || wave === 195)
    ) {
      this.showEnemyTrainer();
      this.showTheOtherMfoVictoryStory(wave);
      return;
    }

    // 🗨️ Victory dialogue
    const trainerName = trainer?.getName(TrainerSlot.NONE, true);
    console.log("[TrainerVictoryPhase] trainerDefeated text trainerName =", trainerName);

    globalScene.ui.showText(
      i18next.t("battle:trainerDefeated", { trainerName }),
      null,
      () => {
        const victoryMessages = trainer?.getVictoryMessages()!;
        console.log("[TrainerVictoryPhase] victoryMessages =", victoryMessages);

        let message: string;
        globalScene.executeWithSeedOffset(() => {
          message = randSeedItem(victoryMessages);
          console.log("[TrainerVictoryPhase] selected victory message =", message);
        }, globalScene.currentBattle.waveIndex);

        const showMessage = () => {
          console.log("[TrainerVictoryPhase] showDialogue");
          const originalFunc = showMessageOrEnd;
          showMessageOrEnd = () =>
            globalScene.ui.showDialogue(message, trainer?.getName(TrainerSlot.TRAINER, true), null, originalFunc);
          showMessageOrEnd();
        };

        let showMessageOrEnd = () => {
          console.log("[TrainerVictoryPhase] END");
          this.end();
        };

        if (victoryMessages?.length > 0) {
          const hasSprite = trainer?.config.hasCharSprite;
          const skip = globalScene.ui.shouldSkipDialogue(message);

          console.log("[TrainerVictoryPhase] hasCharSprite =", hasSprite, "skipDialogue =", skip);

          if (hasSprite && !skip) {
            const originalFunc = showMessageOrEnd;
            showMessageOrEnd = () =>
              globalScene.charSprite.hide().then(() => globalScene.hideFieldOverlay(250).then(() => originalFunc()));

            globalScene
              .showFieldOverlay(500)
              .then(() =>
                globalScene.charSprite
                  .showCharacter(trainer?.getKey()!, getCharVariantFromDialogue(victoryMessages[0]))
                  .then(() => showMessage()),
              );
          } else {
            showMessage();
          }
        } else {
          showMessageOrEnd();
        }
      },
      null,
      true,
    );

    this.showEnemyTrainer();
  }
}
