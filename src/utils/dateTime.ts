export const formatDateTime = (
  value: string | number | Date | null | undefined,
  locale?: string,
  timeZone?: string,
): string => {
  if (value === null || value === undefined || value === "") return "-";

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return typeof value === "string" ? value : "-";
  }

  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
};

export const installDateTimeFormattingGuard = (): void => {
  if (typeof window === "undefined") return;

  const datePrototype = Date.prototype as Date & {
    toLocaleString: (
      locales?: Intl.LocalesArgument,
      options?: Intl.DateTimeFormatOptions,
    ) => string;
  };
  const originalToLocaleString = datePrototype.toLocaleString;

  datePrototype.toLocaleString = function (
    locales?: Intl.LocalesArgument,
    options?: Intl.DateTimeFormatOptions,
  ) {
    const hasDateFields =
      options?.year !== undefined ||
      options?.month !== undefined ||
      options?.day !== undefined;
    const hasTimeFields =
      options?.hour !== undefined ||
      options?.minute !== undefined ||
      options?.second !== undefined ||
      options?.timeStyle !== undefined;
    if (options && hasDateFields && !hasTimeFields) {
      return originalToLocaleString.call(this, locales, options);
    }
    const isDateTimeRequest = options ? hasDateFields || hasTimeFields : true;

    if (!isDateTimeRequest) {
      return originalToLocaleString.call(this, locales, options);
    }

    const sanitized: Intl.DateTimeFormatOptions = options
      ? { ...options }
      : {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        };

    delete sanitized.second;
    delete sanitized.fractionalSecondDigits;
    delete sanitized.timeStyle;
    delete sanitized.dateStyle;

    if (options?.hour === undefined && options?.minute === undefined) {
      sanitized.hour = "numeric";
      sanitized.minute = "2-digit";
    } else {
      sanitized.hour = sanitized.hour ?? "numeric";
      sanitized.minute = sanitized.minute ?? "2-digit";
    }

    if (!hasDateFields && !("year" in sanitized)) {
      sanitized.year = "numeric";
      sanitized.month = "2-digit";
      sanitized.day = "2-digit";
    }

    return originalToLocaleString.call(this, locales, sanitized);
  };
};
