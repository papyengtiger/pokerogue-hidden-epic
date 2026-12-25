import { MoveCategory } from "#enums/move-category";
import { MoveFlags } from "#enums/move-flags";
import { MoveFlags2 } from "#enums/move-flags-2";
import { MoveId } from "#enums/move-id";
import { StatusEffect } from "#enums/status-effect";
import type { Move } from "#moves/move";

/** Base move information, independent of temporary battle conditions, items and abilities. */
const MOVE_TYPE_TAGS: readonly (readonly [MoveFlags | MoveFlags2, string])[] = [
  [MoveFlags.MAKES_CONTACT, "접촉"],
  [MoveFlags.SOUND_BASED, "소리"],
  [MoveFlags.BITING_MOVE, "물기"],
  [MoveFlags.PULSE_MOVE, "파동"],
  [MoveFlags.PUNCHING_MOVE, "펀치"],
  [MoveFlags.SLICING_MOVE, "베기"],
  [MoveFlags.BALLBOMB_MOVE, "탄환"],
  [MoveFlags.POWDER_MOVE, "가루"],
  [MoveFlags.DANCE_MOVE, "춤"],
  [MoveFlags.WIND_MOVE, "바람"],
  [MoveFlags.HEAD_MOVE, "머리"],
  [MoveFlags.BEAM_MOVE, "빔"],
  [MoveFlags.ARROW_MOVE, "화살"],
  [MoveFlags.HORN_MOVE, "뿔"],
  [MoveFlags.KICK_MOVE, "발차기"],
  [MoveFlags.BOOMERANG_MOVE, "부메랑"],
  [MoveFlags.SPEAR_MOVE, "창"],
  [MoveFlags.WING_MOVE, "날개"],
  [MoveFlags.HAMMER_MOVE, "망치"],
  [MoveFlags.CLAW_MOVE, "발톱"],
  [MoveFlags2.PINCH_MOVE, "집게"],
  [MoveFlags2.BEAK_MOVE, "부리"],
  [MoveFlags2.DASH_MOVE, "돌진"],
  [MoveFlags2.SPIN_MOVE, "회전"],
  [MoveFlags2.DRILL_MOVE, "드릴"],
  [MoveFlags2.WHIP_MOVE, "채찍"],
  [MoveFlags2.WHEEL_MOVE, "구르기"],
  [MoveFlags2.THROW_MOVE, "던지기"],
  [MoveFlags2.LIGHT_MOVE, "빛"],
  [MoveFlags2.TAIL_MOVE, "꼬리"],
  [MoveFlags2.PRESS_MOVE, "압착"],
  [MoveFlags2.RISING_MOVE, "상승"],
  [MoveFlags2.EXPLOSION_MOVE, "폭발"],
  [MoveFlags.RECKLESS_MOVE, "반동"],
  [MoveFlags.TRIAGE_MOVE, "회복"],
  [MoveFlags.IGNORE_ABILITIES, "특성무시"],
  [MoveFlags.IGNORE_SUBSTITUTE, "대타무시"],
  [MoveFlags.CHECK_ALL_HITS, "개별명중"],
  [MoveFlags.REFLECTABLE, "반사대상"],
  [MoveFlags.GRAVITY, "중력제한"],
  [MoveFlags.IGNORE_Z_PROTECT, "Z방어관통"],
  [MoveFlags.IGNORE_MAX_GUARD, "다이월무시"],
  [MoveFlags2.REDIRECT_COUNTER, "반격"],
];

const STATUS_TAGS: Partial<Record<StatusEffect, string>> = {
  [StatusEffect.BURN]: "화상",
  [StatusEffect.POISON]: "독",
  [StatusEffect.TOXIC]: "맹독",
  [StatusEffect.PARALYSIS]: "마비",
  [StatusEffect.SLEEP]: "잠듦",
  [StatusEffect.FREEZE]: "얼음",
  [StatusEffect.FROSTBITE]: "동상",
};

/** Read the current move definition; never run a move attribute or change battle state. */
export function getMoveInfoTags(move: Move | null | undefined): string[] {
  if (!move || move.id === MoveId.NONE) {
    return [];
  }

  const tags = new Set<string>();
  for (const [flag, label] of MOVE_TYPE_TAGS) {
    if (move.hasFlag(flag)) {
      tags.add(label);
    }
  }

  // Self/ally moves set IGNORE_PROTECT by default: that is not an offensive bypass.
  if (!move.isAllyTarget() && move.hasFlag(MoveFlags.IGNORE_PROTECT)) {
    tags.add("방어무시");
  }
  if (move.accuracy === -1 && (move.category !== MoveCategory.STATUS || (!move.isAllyTarget() && !move.isMultiTarget()))) {
    tags.add("필중");
  }
  if (move.priority > 0) {
    tags.add("선공");
  } else if (move.priority < 0) {
    tags.add("후공");
  }
  if (move.isMultiTarget()) {
    tags.add(move.category === MoveCategory.STATUS ? "다중대상" : "광역");
  }

  const attrs = [...move.attrs];
  if (move.isChargingMove()) {
    tags.add("차징");
    attrs.push(...move.chargeAttrs);
  }

  const addStatus = (effect: StatusEffect, selfTarget: boolean) => {
    const label = STATUS_TAGS[effect];
    if (label) {
      tags.add(selfTarget ? `자신${label}` : label);
    }
  };

  for (const attr of attrs) {
    // MultiStatusEffectAttr.effect is mutated when used; list every possible result instead.
    if (attr.is("MultiStatusEffectAttr")) {
      for (const effect of attr.effects) {
        addStatus(effect, attr.selfTarget);
      }
    } else if (attr.is("StatusEffectAttr")) {
      addStatus(attr.effect, attr.selfTarget);
    }

    if (attr.is("MultiHitAttr") || attr.is("ChangeMultiHitTypeAttr") || attr.is("SplitMultiHitAttr")) {
      tags.add("연타");
    }
    if (attr.is("CritOnlyAttr")) {
      tags.delete("급소");
      tags.add("확정급소");
    } else if (attr.is("HighCritAttr") && !tags.has("확정급소")) {
      tags.add("급소");
    }
    if (attr.is("OneHitKOAttr")) {
      tags.add("일격기");
    }
    if (attr.is("FixedDamageAttr")) {
      tags.add("고정대미지");
    }
    if (attr.is("IgnoreOpponentStatStagesAttr")) {
      tags.add("상대랭크무시");
    }
    if (attr.is("RecoilAttr")) {
      tags.add("반동");
    }
    if (attr.is("SacrificialAttr") || attr.is("SacrificialAttrOnHit")) {
      tags.add("사용자기절");
    }
    if (attr.is("HitHealAttr")) {
      tags.add("흡수");
    }
    if (attr.is("HealAttr") && !attr.is("ZHealBeforeMoveAttr")) {
      tags.add("회복");
    }
    if (attr.is("FlinchAttr")) {
      tags.add("풀죽음");
    }
    if (attr.is("ConfuseAttr")) {
      tags.add(attr.selfTarget ? "자신혼란" : "혼란");
    }
    if (attr.is("RechargeAttr")) {
      tags.add("행동불가");
    }
    if (attr.is("FrenzyAttr")) {
      tags.add("난동");
    }
    if (attr.is("CounterDamageAttr")) {
      tags.add("반격");
    }
    if (attr.is("ProtectAttr")) {
      tags.add("방어");
    }
    if (attr.is("TrapAttr")) {
      tags.add("구속");
    }
    if (attr.is("StatStageChangeAttr") || attr.is("HighestStatStageChangeAttr")) {
      if (attr.stages > 0) {
        tags.add("능력상승");
      } else if (attr.stages < 0) {
        tags.add("능력하락");
      }
    }
  }

  return [...tags].map(tag => `#${tag}`);
}
