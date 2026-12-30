export const SUBSCRIBER_DISPLAY_ITEMS = [
    { key: 'show_start_date', label: 'Start Date', description: 'Show the group start date on the subscriber group page' },
    { key: 'show_end_date', label: 'End Date', description: 'Show the group end date on the subscriber group page' },
    { key: 'show_commission', label: 'Commission', description: 'Show the commission amount on the subscriber group page' },
    { key: 'show_commission_type', label: 'Type', description: 'Show the commission type on the subscriber group page' },
    { key: 'show_due_schedule', label: 'Due schedule', description: 'Show the Dues / Groups circle and due schedule' },
    { key: 'show_due', label: 'Due', description: 'Show the Due circle and due details' },
    { key: 'show_credit', label: 'Credit', description: 'Show the Credit circle and credit details' },
    { key: 'show_advance', label: 'Advance', description: 'Show the Advance circle and advance details' },
];

export const DEFAULT_SUBSCRIBER_DISPLAY = SUBSCRIBER_DISPLAY_ITEMS.reduce((acc, item) => {
    acc[item.key] = true;
    return acc;
}, {});

const toBool = (value, fallback = true) => {
    if (value === undefined || value === null || value === '') return fallback;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    const raw = String(value).trim().toLowerCase();
    if (['false', '0', 'off', 'no'].includes(raw)) return false;
    if (['true', '1', 'on', 'yes'].includes(raw)) return true;
    return fallback;
};

export const normalizeSubscriberDisplay = (raw) => {
    const source = raw && typeof raw === 'object' ? raw : {};
    return SUBSCRIBER_DISPLAY_ITEMS.reduce((acc, item) => {
        acc[item.key] = toBool(source[item.key], true);
        return acc;
    }, {});
};

export const getSubscriberDisplay = (groupDetails) =>
    normalizeSubscriberDisplay(groupDetails?.subscriberDisplay || groupDetails?.subscriber_display);

export const isSubscriberDisplayOn = (display, key) =>
    normalizeSubscriberDisplay(display)[key] !== false;

export const firstVisibleSubscriberCircle = (display, { isFlexible = false } = {}) => {
    const flags = normalizeSubscriberDisplay(display);
    if (flags.show_due_schedule) return 'groups';
    if (flags.show_due) return 'due';
    if (!isFlexible) return 'auction';
    if (flags.show_credit) return 'credit';
    if (flags.show_advance) return 'advance';
    return null;
};

export const isSubscriberCircleVisible = (circleId, display, { isFlexible = false } = {}) => {
    const flags = normalizeSubscriberDisplay(display);
    if (circleId === 'groups') return flags.show_due_schedule;
    if (circleId === 'due') return flags.show_due;
    if (circleId === 'auction') return !isFlexible;
    if (circleId === 'credit') return flags.show_credit;
    if (circleId === 'advance') return flags.show_advance;
    return true;
};
