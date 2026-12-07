<!-- src/lib/components/shared/OtpInput.svelte -->
<script lang="ts">
  let {
    digits = 6,
    onComplete,
    disabled = false
  }: {
    digits?: number;
    onComplete: (code: string) => void;
    disabled?: boolean;
  } = $props();

  let values = $state<string[]>(Array(digits).fill(''));
  let inputs = $state<HTMLInputElement[]>([]);

  function fireIfComplete() {
    if (values.every((v) => v !== '')) {
      onComplete(values.join(''));
    }
  }

  function handleInput(index: number, e: Event) {
    const input = e.target as HTMLInputElement;
    const val = input.value.replace(/\D/g, '').slice(-1);
    values[index] = val;
    input.value = val;

    if (val && index < digits - 1) {
      inputs[index + 1]?.focus();
    }

    fireIfComplete();
  }

  function handleKeydown(index: number, e: KeyboardEvent) {
    if (e.key === 'Backspace' && !values[index] && index > 0) {
      values[index - 1] = '';
      inputs[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputs[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < digits - 1) {
      inputs[index + 1]?.focus();
    }
  }

  function handlePaste(e: ClipboardEvent) {
    e.preventDefault();
    const text = e.clipboardData?.getData('text')?.replace(/\D/g, '').slice(0, digits) ?? '';
    for (let i = 0; i < digits; i++) {
      values[i] = text[i] ?? '';
    }
    if (text.length >= digits) {
      onComplete(values.join(''));
    } else {
      inputs[Math.min(text.length, digits - 1)]?.focus();
    }
  }

  export function clear() {
    values = Array(digits).fill('');
    inputs[0]?.focus();
  }
</script>

<div class="flex gap-3 justify-center" onpaste={handlePaste}>
  {#each values as v, i}
    <input
      bind:this={inputs[i]}
      type="text"
      inputmode="numeric"
      maxlength="1"
      class="w-12 h-14 text-center text-xl font-mono font-bold rounded-lg
        bg-navy-800-80 border border-accent-15
        text-primary focus:border-accent focus:outline-none transition-colors
        disabled:opacity-50"
      value={v}
      {disabled}
      oninput={(e) => handleInput(i, e)}
      onkeydown={(e) => handleKeydown(i, e)}
      aria-label="Digit {i + 1}"
    />
  {/each}
</div>
