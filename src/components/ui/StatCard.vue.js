import { useI18n } from 'vue-i18n';
const { t } = useI18n();
const __VLS_props = withDefaults(defineProps(), {
    clickable: false,
    variant: 'default',
    expandHint: undefined
});
const __VLS_emit = defineEmits();
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_withDefaultsArg = (function (t) { return t; })({
    clickable: false,
    variant: 'default',
    expandHint: undefined
});
const __VLS_ctx = {};
let __VLS_elements;
let __VLS_components;
let __VLS_directives;
// CSS variable injection 
// CSS variable injection end 
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.clickable && __VLS_ctx.$emit('click');
            // @ts-ignore
            [clickable, $emit,];
        } },
    ...{ class: ([
            'stat-card',
            __VLS_ctx.clickable && 'cursor-pointer hover:shadow-md hover:-translate-y-0.5 transform',
            __VLS_ctx.variant === 'matched' && 'border-success-200 bg-success-50',
            __VLS_ctx.variant === 'unmatched' && 'border-warning-200 bg-warning-50',
            __VLS_ctx.variant === 'issues' && 'border-primary-200 bg-primary-50'
        ]) },
});
// @ts-ignore
[clickable, variant, variant, variant,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-2xl font-bold text-gray-900 mb-1" },
});
(__VLS_ctx.value || __VLS_ctx.number);
// @ts-ignore
[value, number,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-sm text-gray-600 mb-2" },
});
(__VLS_ctx.label);
// @ts-ignore
[label,];
if (__VLS_ctx.clickable) {
    // @ts-ignore
    [clickable,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-xs text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity duration-200" },
    });
    (__VLS_ctx.expandHint ? __VLS_ctx.expandHint : __VLS_ctx.t('expandHint'));
    // @ts-ignore
    [expandHint, expandHint, t,];
}
/** @type {__VLS_StyleScopedClasses['stat-card']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-0']} */ ;
/** @type {__VLS_StyleScopedClasses['group-hover:opacity-100']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-opacity']} */ ;
/** @type {__VLS_StyleScopedClasses['duration-200']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        t: t,
    }),
    __typeEmits: {},
    __typeProps: {},
    props: {},
});
export default (await import('vue')).defineComponent({
    __typeEmits: {},
    __typeProps: {},
    props: {},
});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=StatCard.vue.js.map