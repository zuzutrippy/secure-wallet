<!-- src/lib/components/shared/CardNumberInput.svelte -->
<script lang="ts">
  import { CreditCard } from 'lucide-svelte';

  let {
    value = $bindable(''),
    id = 'card-number',
    placeholder = 'Card or account number'
  }: {
    value: string;
    id?: string;
    placeholder?: string;
  } = $props();

  let touched = $state(false);

  type CardBrand = 'visa' | 'mastercard' | 'amex' | 'discover' | 'unknown';

  function detectBrand(num: string): CardBrand {
    const digits = num.replace(/\D/g, '');
    if (!digits) return 'unknown';
    if (/^3[47]/.test(digits)) return 'amex';
    if (/^4/.test(digits)) return 'visa';
    if (/^5[1-5]/.test(digits)) return 'mastercard';
    if (/^2[2-7]/.test(digits)) {
      const fourDigit = parseInt(digits.substring(0, 4));
      if (fourDigit >= 2221 && fourDigit <= 2720) return 'mastercard';
    }
    if (/^6011|^65|^64[4-9]/.test(digits)) return 'discover';
    return 'unknown';
  }

  const brand = $derived(detectBrand(value));

  const BRAND_ICONS: Record<string, string> = {
    visa: '/card-icons/visa.svg',
    mastercard: '/card-icons/mastercard.svg',
    amex: '/card-icons/amex.svg'
  };

  const brandIcon = $derived(BRAND_ICONS[brand] ?? null);
  const brandLabel = $derived(
    brand === 'visa' ? 'Visa' :
    brand === 'mastercard' ? 'Mastercard' :
    brand === 'amex' ? 'American Express' :
    brand === 'discover' ? 'Discover' :
    'Credit Card'
  );

  function getMaxDigits(b: CardBrand): number {
    return b === 'amex' ? 15 : 16;
  }

  function formatCardNumber(raw: string, b: CardBrand): string {
    const digits = raw.replace(/\D/g, '').slice(0, getMaxDigits(b));
    if (b === 'amex') {
      const parts = [digits.slice(0, 4), digits.slice(4, 10), digits.slice(10, 15)];
      return parts.filter(Boolean).join(' ');
    }
    const parts = [digits.slice(0, 4), digits.slice(4, 8), digits.slice(8, 12), digits.slice(12, 16)];
    return parts.filter(Boolean).join(' ');
  }

  function handleInput(e: Event) {
    const input = e.target as HTMLInputElement;
    const cursorPos = input.selectionStart ?? 0;
    const prevLength = input.value.length;

    const rawDigits = input.value.replace(/\D/g, '');
    const formatted = formatCardNumber(rawDigits, detectBrand(rawDigits));
    value = rawDigits;

    const newLength = formatted.length;
    const diff = newLength - prevLength;
    input.value = formatted;

    requestAnimationFrame(() => {
      const newPos = Math.min(Math.max(cursorPos + diff, 0), formatted.length);
      input.setSelectionRange(newPos, newPos);
    });
  }

  function luhnCheck(num: string): boolean {
    const digits = num.replace(/\D/g, '');
    if (digits.length < 13) return false;
    let sum = 0;
    let alternate = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let n = parseInt(digits[i], 10);
      if (alternate) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
      alternate = !alternate;
    }
    return sum % 10 === 0;
  }

  const rawDigits = $derived(value.replace(/\D/g, ''));
  const isComplete = $derived(rawDigits.length >= 13);
  const isValid = $derived(!isComplete || luhnCheck(rawDigits));
  const displayValue = $derived(formatCardNumber(value, brand));
</script>

<div class="relative">
  <input
    {id}
    type="text"
    inputmode="numeric"
    autocomplete="cc-number"
    class="input-dark w-full font-mono text-sm pr-20 {touched && isComplete && !isValid ? 'border-danger focus:border-danger' : ''}"
    {placeholder}
    value={displayValue}
    oninput={handleInput}
    onblur={() => (touched = true)}
    maxlength={brand === 'amex' ? 17 : 19}
  />

  <div class="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
    {#if touched && isComplete}
      {#if isValid}
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="8" fill="rgba(91,138,114,0.15)" />
          <path d="M5 8l2 2.5 4-5" stroke="#5B8A72" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      {:else}
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="8" fill="rgba(199,91,91,0.15)" />
          <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="#C75B5B" stroke-width="1.5" stroke-linecap="round" />
        </svg>
      {/if}
    {/if}

    {#if brandIcon}
      <img src={brandIcon} alt={brandLabel} class="h-8 w-auto object-contain" />
    {:else if brand === 'discover'}
      <span class="text-[0.5rem] font-bold text-brand bg-orange-10 px-1.5 py-0.5 rounded">
        DISCOVER
      </span>
    {:else}
      <CreditCard size={20} class="text-dim" />
    {/if}
  </div>
</div>
