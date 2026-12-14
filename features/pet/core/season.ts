// 다락방 창밖과 한마디가 쓰는 시간 정보다. 기기의 현지 시각만 쓰고 위치는 묻지 않는다.
// 계절은 북반구 달력을 따른다.
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type DayPart = 'morning' | 'day' | 'evening' | 'night';
export type Occasion = 'christmas' | 'newYear';
export interface Moment { season: Season; part: DayPart; occasion?: Occasion; newYearWeek?: true }

export function seasonOf(date: Date): Season {
  const month = date.getMonth();
  return month < 2 || month === 11 ? 'winter' : month < 5 ? 'spring' : month < 8 ? 'summer' : 'autumn';
}
export function dayPartOf(date: Date): DayPart {
  const hour = date.getHours();
  return hour < 6 || hour >= 20 ? 'night' : hour < 11 ? 'morning' : hour < 17 ? 'day' : 'evening';
}
export function occasionOf(date: Date): Occasion | undefined {
  const month = date.getMonth(), day = date.getDate();
  if (month === 11 && (day === 24 || day === 25)) return 'christmas';
  if (month === 0 && day === 1) return 'newYear';
  return undefined;
}
// 새해 주간: 12월 29일부터 1월 4일까지. 돌려주는 값은 그 주간이 맞이하는 해(1월의 연도)다.
export function newYearSeason(date: Date): number | undefined {
  const month = date.getMonth(), day = date.getDate();
  if (month === 11 && day >= 29) return date.getFullYear() + 1;
  if (month === 0 && day <= 4) return date.getFullYear();
  return undefined;
}
export function momentOf(date: Date): Moment {
  const occasion = occasionOf(date);
  return { season: seasonOf(date), part: dayPartOf(date), ...(occasion && { occasion }), ...(newYearSeason(date) && { newYearWeek: true as const }) };
}
// 위의 값은 정시에만 바뀐다. 다음 정시의 1초 뒤를 돌려준다.
export function nextMomentAt(now: number) {
  const next = new Date(now);
  next.setMinutes(60, 1, 0);
  return next.getTime();
}
