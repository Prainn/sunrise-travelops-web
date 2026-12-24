export type GuestLang = "en" | "zh";

export interface GuestCopy {
  pageTitle: (guestName?: string) => string;
  brandTagline: string;
  verifyTitle: string;
  verifySubtitle: string;
  verifyPlaceholder: string;
  verifyButton: string;
  verifyEmpty: string;
  verifyFailed: string;
  verifyRateLimited: string;
  invalidLinkTitle: string;
  invalidLinkBody: string;
  unavailableTitle: string;
  unavailableBody: string;
  networkErrorTitle: string;
  retry: string;
  switchTraveller: string;
  refresh: string;
  updatedAt: string;
  tabs: {
    overview: string;
    today: string;
    daily: string;
    help: string;
  };
  serviceDays: (days: number) => string;
  nights: (nights: number) => string;
  routeTitle: string;
  citiesTitle: string;
  verifiedForecast: string;
  seasonalReference: string;
  outfitAdvice: string;
  forecastUpdated: string;
  dayLabel: (day: number) => string;
  dateTbd: string;
  todayBadge: string;
  backToToday: string;
  prevDay: string;
  nextDay: string;
  nextMeeting: string;
  meetingTime: string;
  meetingPoint: string;
  todaysHighlight: string;
  scheduleTitle: string;
  tonightStay: string;
  selfLodging: string;
  selfLodgingHint: string;
  tipsTitle: string;
  tomorrowPreview: string;
  showDriver: string;
  driverSubtitle: string;
  driverPrompt: string;
  copyChineseAddress: string;
  copied: string;
  copyFailed: string;
  saveDriverImage: string;
  close: string;
  airportPickup: string;
  airportDropoff: string;
  feeStates: Record<string, string>;
  eventKinds: Record<string, string>;
  helpTitle: string;
  onTripContact: string;
  emergencyContact: string;
  travelTipsTitle: string;
  copyContact: string;
  callNow: string;
  noHelpInfo: string;
  notInTripTodayBefore: string;
  notInTripTodayAfter: string;
  viewOverview: string;
  savePersonalImage: string;
  sharePoster: string;
  exportPersonalTitle: string;
  exportShareTitle: string;
  exportDriverTitle: string;
  posterRatio45: string;
  posterRatio916: string;
  downloadImage: string;
  saveAllPages: string;
  longPressHint: string;
  generatingImage: string;
  generatedAtLabel: string;
  pageCounter: (current: number, total: number) => string;
  sharePrivacyNote: string;
  previewBanner: string;
  noEvents: string;
}

const EN_COPY: GuestCopy = {
  pageTitle: name => name ? `${name}’s Journey` : "My Journey",
  brandTagline: "Private China Journeys",
  verifyTitle: "Unlock Your Itinerary",
  verifySubtitle: "Enter your name as registered with Lynxtour to view your private trip card.",
  verifyPlaceholder: "Your full name (e.g., Emily Watson)",
  verifyButton: "View My Trip",
  verifyEmpty: "Please enter your name",
  verifyFailed: "We could not match that name. Please check the spelling and try again.",
  verifyRateLimited: "Too many attempts. Please wait a minute before trying again.",
  invalidLinkTitle: "Trip Link Incomplete",
  invalidLinkBody: "Please scan the QR code or open the full My Trip link shared by your Lynxtour travel specialist.",
  unavailableTitle: "This Trip Is Unavailable",
  unavailableBody: "This trip link has expired or been revoked. Please contact your Lynxtour specialist if you need assistance.",
  networkErrorTitle: "Unable to load your trip right now",
  retry: "Try Again",
  switchTraveller: "Switch Traveller",
  refresh: "Refresh",
  updatedAt: "Updated",
  tabs: {
    overview: "Overview",
    today: "Today",
    daily: "Daily",
    help: "Help",
  },
  serviceDays: (days) => `${days} ${days === 1 ? "Service Day" : "Service Days"}`,
  nights: (nights) => `${nights} ${nights === 1 ? "Night" : "Nights"}`,
  routeTitle: "Journey Route",
  citiesTitle: "Destinations & Weather",
  verifiedForecast: "Verified Forecast",
  seasonalReference: "Seasonal Reference",
  outfitAdvice: "What to Wear",
  forecastUpdated: "Updated",
  dayLabel: (day) => `Day ${day}`,
  dateTbd: "Date TBD",
  todayBadge: "Today",
  backToToday: "Back to Today",
  prevDay: "Previous",
  nextDay: "Next",
  nextMeeting: "Next Meeting",
  meetingTime: "Meeting Time",
  meetingPoint: "Meeting Point",
  todaysHighlight: "Today's Highlight",
  scheduleTitle: "Daily Schedule",
  tonightStay: "Tonight's Stay",
  selfLodging: "Self-Arranged Accommodation",
  selfLodgingHint: "Accommodation for tonight is arranged independently.",
  tipsTitle: "Helpful Tips",
  tomorrowPreview: "Tomorrow's Preview",
  showDriver: "Show Driver",
  driverSubtitle: "Chinese address for taxi or driver",
  driverPrompt: "师傅您好，请送我去这里：",
  copyChineseAddress: "Copy Address",
  copied: "Copied",
  copyFailed: "Copy failed",
  saveDriverImage: "Save Card Image",
  close: "Close",
  airportPickup: "Airport / Station Pickup",
  airportDropoff: "Airport / Station Drop-off",
  feeStates: {
    INCLUDED: "Included",
    EXCLUDED: "Excluded",
    OPTIONAL: "Optional",
    RECOMMENDED: "Recommended",
    SELF_PAY: "Self-pay",
    UNKNOWN: "TBD",
  },
  eventKinds: {
    visit: "Sightseeing",
    meal: "Dining",
    transport: "Transfer",
    service: "Service",
  },
  helpTitle: "Travel Assistance",
  onTripContact: "On-Trip Concierge",
  emergencyContact: "Emergency Contact",
  travelTipsTitle: "Good to Know",
  copyContact: "Copy",
  callNow: "Call",
  noHelpInfo: "Contact details will be updated before departure.",
  notInTripTodayBefore: "Your journey hasn't started yet. Here is your Day 1 preview, or explore the full Overview.",
  notInTripTodayAfter: "Your journey has concluded. You can still review all itinerary details during the 7-day post-trip window.",
  viewOverview: "View Overview",
  savePersonalImage: "Save Image",
  sharePoster: "Share Poster",
  exportPersonalTitle: "Save Trip Image",
  exportShareTitle: "Social Share Poster",
  exportDriverTitle: "Driver Card Image",
  posterRatio45: "4:5 Feed (1080×1350)",
  posterRatio916: "9:16 Story (1080×1920)",
  downloadImage: "Save Image",
  saveAllPages: "Save Page",
  longPressHint: "On mobile, you can also press and hold any image below to save directly to Photos.",
  generatingImage: "Preparing crisp image...",
  generatedAtLabel: "Generated",
  pageCounter: (current, total) => `Page ${current} / ${total}`,
  sharePrivacyNote: "Hotels, dates, flight/train numbers, meeting points, contacts, and personal names are automatically excluded.",
  previewBanner: "Admin Chinese Preview (Draft)",
  noEvents: "Leisure time or flexible schedule.",
};

const ZH_COPY: GuestCopy = {
  pageTitle: name => name ? `${name}的旅程` : "我的旅程",
  brandTagline: "Lynxtour 定制旅程",
  verifyTitle: "验证姓名查看行程",
  verifySubtitle: "请输入您在 Lynxtour 登记的出行姓名，解锁您的专属行程卡片。",
  verifyPlaceholder: "请输入登记姓名（如 Emily Watson）",
  verifyButton: "进入我的行程",
  verifyEmpty: "请输入您的姓名",
  verifyFailed: "未匹配到该姓名，请核对拼写后重试。",
  verifyRateLimited: "尝试过于频繁，请稍候一分钟后再试。",
  invalidLinkTitle: "行程链接不完整",
  invalidLinkBody: "请扫描 Lynxtour 行程顾问提供的专属二维码，或打开完整的行程链接。",
  unavailableTitle: "行程已失效或不可访问",
  unavailableBody: "该行程卡片已到期或已被撤销。如需帮助，请联系您的 Lynxtour 行程顾问。",
  networkErrorTitle: "暂时无法加载行程",
  retry: "重新加载",
  switchTraveller: "切换出行人",
  refresh: "刷新",
  updatedAt: "更新于",
  tabs: {
    overview: "总览",
    today: "今天",
    daily: "每日行程",
    help: "旅行帮助",
  },
  serviceDays: (days) => `${days} 个服务日`,
  nights: (nights) => `${nights} 晚住宿`,
  routeTitle: "旅程路线",
  citiesTitle: "城市与天气",
  verifiedForecast: "已核实预报",
  seasonalReference: "当季参考",
  outfitAdvice: "穿衣建议",
  forecastUpdated: "更新于",
  dayLabel: (day) => `第 ${day} 天`,
  dateTbd: "待定日期",
  todayBadge: "今天",
  backToToday: "回到今天",
  prevDay: "前一天",
  nextDay: "后一天",
  nextMeeting: "集合提醒",
  meetingTime: "集合时间",
  meetingPoint: "集合地点",
  todaysHighlight: "今日亮点",
  scheduleTitle: "今日安排",
  tonightStay: "今晚入住",
  selfLodging: "客人自订住宿",
  selfLodgingHint: "当晚住宿由客人自行安排。",
  tipsTitle: "温馨提示",
  tomorrowPreview: "明日预告",
  showDriver: "给司机看",
  driverSubtitle: "中文大字地址卡（供出租车或司机查看）",
  driverPrompt: "师傅您好，请送我去这里：",
  copyChineseAddress: "复制地址",
  copied: "已复制",
  copyFailed: "复制失败",
  saveDriverImage: "单独存图",
  close: "关闭",
  airportPickup: "接机 / 接站",
  airportDropoff: "送机 / 送站",
  feeStates: {
    INCLUDED: "已包含",
    EXCLUDED: "不含",
    OPTIONAL: "可选",
    RECOMMENDED: "推荐",
    SELF_PAY: "自理",
    UNKNOWN: "待确认",
  },
  eventKinds: {
    visit: "游览",
    meal: "餐食",
    transport: "交通",
    service: "服务",
  },
  helpTitle: "旅行帮助",
  onTripContact: "当团联系方式",
  emergencyContact: "紧急联系",
  travelTipsTitle: "出行须知",
  copyContact: "复制",
  callNow: "拨打",
  noHelpInfo: "出发前将为您补充当团联系信息。",
  notInTripTodayBefore: "行程尚未开始，为您展示第 1 天安排，您也可以先查看旅程总览。",
  notInTripTodayAfter: "行程已圆满结束，结束日后 7 天内仍可随时回看。",
  viewOverview: "查看总览",
  savePersonalImage: "保存图片",
  sharePoster: "分享海报",
  exportPersonalTitle: "保存行程图片",
  exportShareTitle: "生成社媒分享海报",
  exportDriverTitle: "司机大字卡图片",
  posterRatio45: "4:5 竖版 (1080×1350)",
  posterRatio916: "9:16 故事版 (1080×1920)",
  downloadImage: "保存图片",
  saveAllPages: "保存此页",
  longPressHint: "如浏览器未自动保存，可直接长按下方原图保存到手机相册。",
  generatingImage: "正在生成高清图片...",
  generatedAtLabel: "生成时间",
  pageCounter: (current, total) => `第 ${current} / ${total} 张`,
  sharePrivacyNote: "分享海报已自动隐藏酒店、具体日期、班次、集合点、电话与个人姓名。",
  previewBanner: "后台中文草稿预览",
  noEvents: "当日自由活动或弹性安排。",
};

export function getGuestCopy(lang: GuestLang): GuestCopy {
  return lang === "zh" ? ZH_COPY : EN_COPY;
}

/** 格式化 YYYY-MM-DD 为面向客人的友好日期。 */
export function formatGuestDate(date: string | null, lang: GuestLang, withWeekday = false): string {
  if (!date) return getGuestCopy(lang).dateTbd;
  const parts = date.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return date;
  const [year, month, day] = parts as [number, number, number];
  const d = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (lang === "zh") {
    const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    const base = `${month}月${day}日`;
    return withWeekday ? `${base} ${weekdays[d.getUTCDay()]}` : base;
  }
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const base = `${months[month - 1]} ${day}`;
  return withWeekday ? `${weekdays[d.getUTCDay()]}, ${base}` : base;
}

export function formatGuestDateRange(dates: (string | null)[], lang: GuestLang): string {
  const valid = dates.filter((d): d is string => Boolean(d));
  if (!valid.length) return getGuestCopy(lang).dateTbd;
  const first = valid[0]!;
  const last = valid[valid.length - 1]!;
  if (first === last) {
    const year = first.slice(0, 4);
    return lang === "zh" ? `${year}年${formatGuestDate(first, "zh")}` : `${formatGuestDate(first, "en")}, ${year}`;
  }
  const firstYear = first.slice(0, 4);
  const lastYear = last.slice(0, 4);
  if (lang === "zh") {
    return firstYear === lastYear
      ? `${firstYear}年${formatGuestDate(first, "zh")} – ${formatGuestDate(last, "zh")}`
      : `${firstYear}年${formatGuestDate(first, "zh")} – ${lastYear}年${formatGuestDate(last, "zh")}`;
  }
  return firstYear === lastYear
    ? `${formatGuestDate(first, "en")} – ${formatGuestDate(last, "en")}, ${lastYear}`
    : `${formatGuestDate(first, "en")}, ${firstYear} – ${formatGuestDate(last, "en")}, ${lastYear}`;
}

/** 当前北京时间（目的地中国本地）自然日 YYYY-MM-DD。 */
export function getShanghaiToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function formatLocalTimestamp(iso: string | Date, lang: GuestLang): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return typeof iso === "string" ? iso : "";
  return new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-US", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
