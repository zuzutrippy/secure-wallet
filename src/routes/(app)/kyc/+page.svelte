<!-- src/routes/(app)/kyc/+page.svelte -->
<script lang="ts">
  import { Shield, ShieldCheck, Upload, Check, X, AlertCircle, AlertTriangle, Clock, FileText, Camera, MapPin, CreditCard, ChevronRight, ArrowLeft } from 'lucide-svelte';
  import { addToast } from '$lib/stores/toastStore';
  import { invalidateAll } from '$app/navigation';
  import { deserialize } from '$app/forms';
  import { getDocStatusColor, getDocStatusLabel } from '$lib/utils/status';
  import { getAddressFormat, buildAddressString } from '$lib/data/addressFormats';
  import CardNumberInput from '$lib/components/shared/CardNumberInput.svelte';

  let { data } = $props();

  const kycData = $derived(data.kyc ?? {
    currentTier: 0,
    status: 'not-started' as const,
    submittedAt: null as string | null,
    verifiedAt: null as string | null,
    documents: {
      idFront: 'not-uploaded', idFrontKey: null as string | null,
      idBack: 'not-uploaded', idBackKey: null as string | null,
      selfie: 'not-uploaded', selfieKey: null as string | null,
      proofOfAddress: 'not-uploaded', proofOfAddressKey: null as string | null,
      bankStatement: 'not-uploaded', bankStatementKey: null as string | null
    },
    personalInfo: { fullName: '', dateOfBirth: '', nationality: '', address: '', completed: false },
    paymentMethod: { bankName: '', cardHolder: '', cardNumber: '', completed: false }
  });
  
  const KYC_TIER_DEFAULTS = [
    { tier: 0, name: 'Unverified', requirements: ['Create account', 'Verify email address'], limits: { dailyWithdrawal: '$0', monthlyWithdrawal: '$0', fiatOnRamp: false, staking: false, sendReceive: true } },
    { tier: 1, name: 'Basic', requirements: ['Personal information', 'Date of birth', 'Country of residence'], limits: { dailyWithdrawal: '$1,000', monthlyWithdrawal: '$10,000', fiatOnRamp: false, staking: true, sendReceive: true } },
    { tier: 2, name: 'Verified', requirements: ['Government-issued photo ID', 'Selfie verification', 'Proof of address'], limits: { dailyWithdrawal: '$25,000', monthlyWithdrawal: '$100,000', fiatOnRamp: true, staking: true, sendReceive: true } },
    { tier: 3, name: 'Enhanced', requirements: ['Bank statement (within 90 days)', 'Source of funds declaration'], limits: { dailyWithdrawal: '$100,000', monthlyWithdrawal: 'Unlimited', fiatOnRamp: true, staking: true, sendReceive: true } }
  ];

  const kycTiers = $derived(data.tiers?.length ? data.tiers : KYC_TIER_DEFAULTS);

  const currentTierData = $derived(kycTiers[kycData.currentTier] ?? kycTiers[0]);
  const nextTierData = $derived(kycData.currentTier < 3 ? kycTiers[kycData.currentTier + 1] : null);

  const showPaymentStep = $derived(!!data.tier3Enabled && (data.kyc?.currentTier ?? 0) >= 2);

  const paymentMethodStatus = $derived<string>(
    !showPaymentStep ? 'not-uploaded' :
    kycData.paymentMethod?.completed ? 'uploaded' : 'not-uploaded'
  );

  const docs = $derived([
    { key: 'idFront', label: 'Government ID (Front)', description: "Passport, driver's license, or national ID card", icon: FileText, status: kycData.documents.idFront },
    { key: 'idBack', label: 'Government ID (Back)', description: 'Back side of your identification document', icon: FileText, status: kycData.documents.idBack },
    { key: 'selfie', label: 'Selfie Verification', description: 'A clear photo of your face holding your ID', icon: Camera, status: kycData.documents.selfie },
    { key: 'proofOfAddress', label: 'Proof of Address', description: 'Utility bill or bank statement from the last 3 months', icon: MapPin, status: kycData.documents.proofOfAddress },
    { key: 'bankStatement', label: 'Bank Statement', description: 'Recent financial statement (within 90 days)', icon: FileText, status: kycData.documents.bankStatement },
    ...(showPaymentStep ? [{ key: 'paymentMethod', label: 'Payment Method', description: 'Bank card or account for Tier 3 verification', icon: CreditCard, status: paymentMethodStatus }] : [])
  ]);

  const personalFields = $derived([
    { label: 'Full Name', value: kycData.personalInfo.fullName || '—' },
    { label: 'Date of Birth', value: kycData.personalInfo.dateOfBirth ? new Date(kycData.personalInfo.dateOfBirth).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '—' },
    { label: 'Nationality', value: kycData.personalInfo.nationality || '—' },
    { label: 'Address', value: kycData.personalInfo.address || '—' }
  ]);

  let uploading = $state<string | null>(null);
  let dragOver = $state<string | null>(null);

  function handleDragOver(e: DragEvent, docType: string) {
    e.preventDefault();
    dragOver = docType;
  }

  function handleDragLeave(e: DragEvent) {
    e.preventDefault();
    dragOver = null;
  }

  function handleDrop(e: DragEvent, docType: string) {
    e.preventDefault();
    dragOver = null;
    const file = e.dataTransfer?.files?.[0];
    if (file) uploadFile(docType, file);
  }

  async function uploadFile(docType: string, file: File) {
    uploading = docType;
    const body = new FormData();
    body.set('file', file);
    body.set('docType', docType);

    try {
      const response = await fetch('/kyc?/uploadDocument', { method: 'POST', body });
      const result = deserialize(await response.text());

      if (result.type === 'success') {
        addToast('Document uploaded successfully', 'success');
        await invalidateAll();
      } else if (result.type === 'failure') {
        const err = (result.data as { error?: string } | undefined)?.error;
        addToast(err ?? 'Upload failed', 'error');
      } else {
        addToast('Upload failed', 'error');
      }
    } catch {
      addToast('Network error during upload', 'error');
    } finally {
      uploading = null;
    }
  }

  function handleFileSelect(docType: string, event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) uploadFile(docType, file);
    input.value = '';
  }

  async function savePersonalInfo() {
    const body = new FormData();
    body.set('fullName', formName);
    body.set('dateOfBirth', formDOB);
    body.set('nationality', formNationality);
    body.set('address', buildAddressString(formStreet, formCity, formState, formPostalCode));
    const response = await fetch('/kyc?/submitPersonalInfo', { method: 'POST', body });
    const result = await response.json();
    if (result.type === 'success') {
      await invalidateAll();
      return true;
    }
    addToast('Failed to save personal info', 'error');
    return false;
  }

  // Wizard state
  let showVerificationWizard = $state(false);
  let wizardStep = $state(1);

  let formName = $state(data.kyc?.personalInfo.fullName ?? '');
  let formDOB = $state(data.kyc?.personalInfo.dateOfBirth ?? '');
  let formNationality = $state(data.kyc?.personalInfo.nationality ?? '');
  let formStreet = $state(data.kyc?.personalInfo.address ?? '');
  let formCity = $state('');
  let formState = $state('');
  let formPostalCode = $state('');

  const addressFormat = $derived(getAddressFormat(formNationality));

  // Address fields render dynamically per nationality — read/write the matching
  // state variable by field key. Values persist across nationality changes.
  function getAddressValue(key: 'city' | 'state' | 'postalCode'): string {
    return key === 'city' ? formCity : key === 'state' ? formState : formPostalCode;
  }

  function setAddressValue(key: 'city' | 'state' | 'postalCode', value: string) {
    if (key === 'city') formCity = value;
    else if (key === 'state') formState = value;
    else formPostalCode = value;
  }

  const idFrontUploaded = $derived(kycData.documents.idFront === 'uploaded' || kycData.documents.idFront === 'verified');
  const idBackUploaded = $derived(kycData.documents.idBack === 'uploaded' || kycData.documents.idBack === 'verified');
  const selfieUploaded = $derived(kycData.documents.selfie === 'uploaded' || kycData.documents.selfie === 'verified');
  const proofUploaded = $derived(kycData.documents.proofOfAddress === 'uploaded' || kycData.documents.proofOfAddress === 'verified');
  const bankStatementUploaded = $derived(kycData.documents.bankStatement === 'uploaded' || kycData.documents.bankStatement === 'verified');

  function startVerification(step = 1) {
    showVerificationWizard = true;
    wizardStep = step;
  }

  async function nextStep() {
    if (wizardStep === 1) {
      const ok = await savePersonalInfo();
      if (!ok) return;
    }
    if (wizardStep < 6) wizardStep++;
  }

  function prevStep() {
    if (wizardStep > 1) wizardStep--;
  }

  async function completeVerification() {
    const response = await fetch('/kyc?/submitForReview', { method: 'POST', body: new FormData() });
    const result = deserialize(await response.text());
    if (result.type === 'success') {
      addToast('KYC verification submitted successfully!', 'success');
      await invalidateAll();
      wizardStep = successStep;
    } else {
      addToast('Failed to submit for review', 'error');
    }
  }

  // ===== Tier 3 — Payment Method =====
  let paymentBankName = $state(data.kyc?.paymentMethod?.bankName ?? '');
  let paymentCardHolder = $state(data.kyc?.paymentMethod?.cardHolder ?? '');
  let paymentCardNumber = $state(data.kyc?.paymentMethod?.cardNumber ?? '');
  let submittingPayment = $state(false);

  const stepLabels = $derived(
    showPaymentStep
      ? ['Personal Info', 'ID Document', 'Selfie', 'Address Proof', 'Bank Statement', 'Review', 'Payment Method']
      : ['Personal Info', 'ID Document', 'Selfie', 'Address Proof', 'Bank Statement', 'Review']
  );
  const totalSteps = $derived(stepLabels.length);
  const successStep = $derived(totalSteps + 1);

  async function submitPaymentMethod() {
    if (!paymentBankName || !paymentCardHolder || !paymentCardNumber) {
      addToast('Please fill in all payment method fields', 'error');
      return;
    }
    submittingPayment = true;
    const body = new FormData();
    body.set('bankName', paymentBankName);
    body.set('cardHolder', paymentCardHolder);
    body.set('cardNumber', paymentCardNumber);

    try {
      const response = await fetch('/kyc?/submitPaymentMethod', { method: 'POST', body });
      const result = deserialize(await response.text());
      if (result.type === 'success') {
        addToast('Payment method submitted for review', 'success');
        await invalidateAll();
      } else {
        const err = result.type === 'failure' ? (result.data as { error?: string } | undefined)?.error : null;
        addToast(err ?? 'Failed to submit payment method', 'error');
      }
    } catch {
      addToast('Network error submitting payment method', 'error');
    } finally {
      submittingPayment = false;
    }
  }
</script>

{#if showVerificationWizard}
  <div class="space-y-6">
    <button class="flex items-center gap-2 text-sm text-accent hover:text-accent-light transition-colors"
      onclick={() => showVerificationWizard = false}>
      <ArrowLeft size={16} />
      Back to KYC Overview
    </button>

    <!-- Progress Steps -->
    <div class="glass-card p-5">
      <div class="flex items-center justify-between mb-2">
        <h3 class="text-base font-semibold text-primary">Verification Progress</h3>
        <span class="text-xs text-muted">Step {Math.min(wizardStep, totalSteps)} of {totalSteps}</span>
      </div>
      <div class="flex gap-1.5">
        {#each Array.from({ length: totalSteps }, (_, i) => i + 1) as step}
          <div class="flex-1 h-1.5 rounded-full transition-all duration-300
            {step <= wizardStep ? 'bg-accent' : 'bg-muted-15'}">
          </div>
        {/each}
      </div>
      <div class="flex justify-between mt-2">
        {#each stepLabels as label, i}
          <span class="text-[0.5625rem] hide-mobile-inline" style="color: {i + 1 <= wizardStep ? 'var(--accent)' : 'var(--text-dim)'};">{label}</span>
        {/each}
      </div>
    </div>

    <!-- Step Content -->
    <div class="max-w-2xl">
      {#if wizardStep === 1}
        <div class="glass-card p-6 space-y-5">
          <div>
            <h2 class="text-lg font-semibold text-primary">Personal Information</h2>
            <p class="text-sm text-muted mt-1">Please provide your legal name and details as they appear on your identification document.</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="sm:col-span-2">
              <label for="kyc-full-name" class="stat-label block mb-1.5">Full Legal Name</label>
              <input id="kyc-full-name" type="text" class="input-dark text-sm w-full" bind:value={formName} />
            </div>
            <div>
              <label for="kyc-dob" class="stat-label block mb-1.5">Date of Birth</label>
              <input id="kyc-dob" type="date" class="input-dark text-sm w-full" bind:value={formDOB} />
            </div>
            <div>
              <label for="kyc-nationality" class="stat-label block mb-1.5">Nationality</label>
              <select id="kyc-nationality" class="input-dark text-sm w-full" bind:value={formNationality}>
                <option value="" disabled>Select country</option>
                <option>United Kingdom</option>
                <option>Germany</option>
                <option>France</option>
                <option>Netherlands</option>
                <option>Belgium</option>
                <option>Luxembourg</option>
                <option>Switzerland</option>
                <option>Austria</option>
                <option>Ireland</option>
                <option>Spain</option>
                <option>Portugal</option>
                <option>Italy</option>
                <option>Malta</option>
                <option>Greece</option>
                <option>Cyprus</option>
                <option>Sweden</option>
                <option>Denmark</option>
                <option>Norway</option>
                <option>Finland</option>
                <option>Iceland</option>
                <option>Poland</option>
                <option>Czech Republic</option>
                <option>Estonia</option>
                <option>Lithuania</option>
                <option>Slovenia</option>
                <option>Canada</option>
                <option>Australia</option>
                <option>New Zealand</option>
                <option>Japan</option>
                <option>Singapore</option>
                <option>United Arab Emirates</option>
                <option>Israel</option>
                <option>Other</option>
              </select>
            </div>
          </div>

          <div class="divider"></div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="sm:col-span-2">
              <label for="kyc-street" class="stat-label block mb-1.5">{addressFormat.streetLabel}</label>
              <input id="kyc-street" type="text" class="input-dark text-sm w-full" placeholder={addressFormat.streetPlaceholder} bind:value={formStreet} />
            </div>
            {#each addressFormat.fields as field (field.key)}
              <div class={field.width === 'full' ? 'sm:col-span-2' : ''}>
                <label for="kyc-{field.key}" class="stat-label block mb-1.5">
                  {field.label}
                  {#if !field.required}<span class="text-dim font-normal normal-case">(optional)</span>{/if}
                </label>
                <input
                  id="kyc-{field.key}"
                  type="text"
                  class="input-dark text-sm w-full"
                  placeholder={field.placeholder}
                  bind:value={() => getAddressValue(field.key), (v) => setAddressValue(field.key, v)}
                />
              </div>
            {/each}
          </div>

          <div class="flex justify-end">
            <button class="btn-gold flex items-center gap-1.5" onclick={nextStep}>
              Continue
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

      {:else if wizardStep === 2}
        <div class="glass-card p-6 space-y-5">
          <div>
            <h2 class="text-lg font-semibold text-primary">Identity Document</h2>
            <p class="text-sm text-muted mt-1">Upload a clear photo of your government-issued ID. We accept passports, driver's licenses, and national ID cards.</p>
          </div>

          <div>
            <p class="stat-label block mb-2">Front of ID</p>
            {#if idFrontUploaded}
              <div class="flex items-center gap-3 p-4 rounded-xl border border-success-20 bg-success-3">
                <Check size={20} class="text-success" />
                <div class="flex-1">
                  <p class="text-sm text-primary">ID Front</p>
                  <p class="text-xs text-dim">
                    {kycData.documents.idFront === 'verified' ? 'Verified' : 'Under review'}
                  </p>
                </div>
                {#if kycData.documents.idFrontKey}
                  <a href="/api/documents/{kycData.documents.idFrontKey}" target="_blank" class="text-xs text-accent hover:text-accent-dark">View</a>
                {/if}
              </div>
            {:else}
              <label
                class="w-full p-8 rounded-xl border-2 border-dashed transition-colors text-center cursor-pointer block
                  {dragOver === 'idFront'
                    ? 'border-accent bg-accent-6'
                    : 'border-accent-15 hover:border-accent-30 bg-navy-800-30'}"
                ondragover={(e) => handleDragOver(e, 'idFront')}
                ondragleave={handleDragLeave}
                ondrop={(e) => handleDrop(e, 'idFront')}
              >
                {#if uploading === 'idFront'}
                  <div class="flex items-center justify-center gap-2">
                    <div class="loading-spinner-sm"></div>
                    <span class="text-sm text-muted">Uploading...</span>
                  </div>
                {:else}
                  <Upload size={24} class="text-muted mx-auto mb-2" />
                  <p class="text-sm text-muted">
                    {dragOver === 'idFront' ? 'Drop file here' : 'Click or drag ID Front here'}
                  </p>
                  <p class="text-xs text-dim mt-1">PDF, JPEG, or PNG — Max 10MB</p>
                {/if}
                <input type="file" class="hidden" accept=".pdf,.jpg,.jpeg,.png"
                       onchange={(e) => handleFileSelect('idFront', e)}
                       disabled={uploading !== null} />
              </label>
            {/if}
          </div>

          <div>
            <p class="stat-label block mb-2">Back of ID</p>
            {#if idBackUploaded}
              <div class="flex items-center gap-3 p-4 rounded-xl border border-success-20 bg-success-3">
                <Check size={20} class="text-success" />
                <div class="flex-1">
                  <p class="text-sm text-primary">ID Back</p>
                  <p class="text-xs text-dim">
                    {kycData.documents.idBack === 'verified' ? 'Verified' : 'Under review'}
                  </p>
                </div>
                {#if kycData.documents.idBackKey}
                  <a href="/api/documents/{kycData.documents.idBackKey}" target="_blank" class="text-xs text-accent hover:text-accent-dark">View</a>
                {/if}
              </div>
            {:else}
              <label
                class="w-full p-8 rounded-xl border-2 border-dashed transition-colors text-center cursor-pointer block
                  {dragOver === 'idBack'
                    ? 'border-accent bg-accent-6'
                    : 'border-accent-15 hover:border-accent-30 bg-navy-800-30'}"
                ondragover={(e) => handleDragOver(e, 'idBack')}
                ondragleave={handleDragLeave}
                ondrop={(e) => handleDrop(e, 'idBack')}
              >
                {#if uploading === 'idBack'}
                  <div class="flex items-center justify-center gap-2">
                    <div class="loading-spinner-sm"></div>
                    <span class="text-sm text-muted">Uploading...</span>
                  </div>
                {:else}
                  <Upload size={24} class="text-muted mx-auto mb-2" />
                  <p class="text-sm text-muted">
                    {dragOver === 'idBack' ? 'Drop file here' : 'Click or drag ID Back here'}
                  </p>
                  <p class="text-xs text-dim mt-1">PDF, JPEG, or PNG — Max 10MB</p>
                {/if}
                <input type="file" class="hidden" accept=".pdf,.jpg,.jpeg,.png"
                       onchange={(e) => handleFileSelect('idBack', e)}
                       disabled={uploading !== null} />
              </label>
            {/if}
          </div>

          <div class="flex justify-between">
            <button class="btn-ghost" onclick={prevStep}>Back</button>
            <button class="btn-gold flex items-center gap-1.5" onclick={nextStep} disabled={!idFrontUploaded || !idBackUploaded}>
              Continue
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

      {:else if wizardStep === 3}
        <div class="glass-card p-6 space-y-5">
          <div>
            <h2 class="text-lg font-semibold text-primary">Selfie Verification</h2>
            <p class="text-sm text-muted mt-1">Take a clear photo of yourself holding your ID next to your face. Both your face and the ID must be clearly visible.</p>
          </div>

          <div class="rounded-xl p-4 bg-accent-4 border border-accent-8">
            <p class="text-xs font-semibold text-accent mb-2">Tips for a successful verification:</p>
            <ul class="space-y-1.5">
              {#each [
                'Use good lighting — avoid shadows on your face',
                'Hold your ID next to your face, not covering it',
                'Ensure all text on the ID is readable',
                'Remove hats, sunglasses, or masks',
                'Look directly at the camera'
              ] as tip}
                <li class="text-xs text-muted flex items-start gap-2">
                  <Check size={12} class="text-accent mt-0.5 flex-shrink-0" />
                  {tip}
                </li>
              {/each}
            </ul>
          </div>

          {#if selfieUploaded}
            <div class="flex items-center gap-3 p-4 rounded-xl border border-success-20 bg-success-3">
              <Check size={20} class="text-success" />
              <div class="flex-1">
                <p class="text-sm text-primary">Selfie</p>
                <p class="text-xs text-dim">
                  {kycData.documents.selfie === 'verified' ? 'Verified' : 'Under review'}
                </p>
              </div>
              {#if kycData.documents.selfieKey}
                <a href="/api/documents/{kycData.documents.selfieKey}" target="_blank" class="text-xs text-accent hover:text-accent-dark">View</a>
              {/if}
            </div>
          {:else}
            <label
              class="w-full p-10 rounded-xl border-2 border-dashed transition-colors text-center cursor-pointer block
                {dragOver === 'selfie'
                  ? 'border-accent bg-accent-6'
                  : 'border-accent-15 hover:border-accent-30 bg-navy-800-30'}"
              ondragover={(e) => handleDragOver(e, 'selfie')}
              ondragleave={handleDragLeave}
              ondrop={(e) => handleDrop(e, 'selfie')}
            >
              {#if uploading === 'selfie'}
                <div class="flex items-center justify-center gap-2">
                  <div class="loading-spinner-sm"></div>
                  <span class="text-sm text-muted">Uploading...</span>
                </div>
              {:else}
                <Camera size={32} class="text-muted mx-auto mb-3" />
                <p class="text-sm text-muted">
                  {dragOver === 'selfie' ? 'Drop file here' : 'Click or drag selfie here'}
                </p>
                <p class="text-xs text-dim mt-1">JPEG or PNG — Max 10MB</p>
              {/if}
              <input type="file" class="hidden" accept=".jpg,.jpeg,.png"
                     onchange={(e) => handleFileSelect('selfie', e)}
                     disabled={uploading !== null} />
            </label>
          {/if}

          <div class="flex justify-between">
            <button class="btn-ghost" onclick={prevStep}>Back</button>
            <button class="btn-gold flex items-center gap-1.5" onclick={nextStep} disabled={!selfieUploaded}>
              Continue
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

      {:else if wizardStep === 4}
        <div class="glass-card p-6 space-y-5">
          <div>
            <h2 class="text-lg font-semibold text-primary">Proof of Address</h2>
            <p class="text-sm text-muted mt-1">Upload a document that confirms your residential address. The document must be dated within the last 3 months.</p>
          </div>

          <div class="rounded-xl p-4 bg-accent-4 border border-accent-8">
            <p class="text-xs font-semibold text-accent mb-2">Accepted documents:</p>
            <ul class="space-y-1.5">
              {#each [
                'Utility bill (electricity, water, gas, internet)',
                'Bank statement or credit card statement',
                'Government-issued letter or tax document',
                'Tenancy agreement or lease contract'
              ] as doc}
                <li class="text-xs text-muted flex items-start gap-2">
                  <FileText size={12} class="text-accent mt-0.5 flex-shrink-0" />
                  {doc}
                </li>
              {/each}
            </ul>
          </div>

          {#if proofUploaded}
            <div class="flex items-center gap-3 p-4 rounded-xl border border-success-20 bg-success-3">
              <Check size={20} class="text-success" />
              <div class="flex-1">
                <p class="text-sm text-primary">Proof of Address</p>
                <p class="text-xs text-dim">
                  {kycData.documents.proofOfAddress === 'verified' ? 'Verified' : 'Under review'}
                </p>
              </div>
              {#if kycData.documents.proofOfAddressKey}
                <a href="/api/documents/{kycData.documents.proofOfAddressKey}" target="_blank" class="text-xs text-accent hover:text-accent-dark">View</a>
              {/if}
            </div>
          {:else}
            <label
              class="w-full p-8 rounded-xl border-2 border-dashed transition-colors text-center cursor-pointer block
                {dragOver === 'proofOfAddress'
                  ? 'border-accent bg-accent-6'
                  : 'border-accent-15 hover:border-accent-30 bg-navy-800-30'}"
              ondragover={(e) => handleDragOver(e, 'proofOfAddress')}
              ondragleave={handleDragLeave}
              ondrop={(e) => handleDrop(e, 'proofOfAddress')}
            >
              {#if uploading === 'proofOfAddress'}
                <div class="flex items-center justify-center gap-2">
                  <div class="loading-spinner-sm"></div>
                  <span class="text-sm text-muted">Uploading...</span>
                </div>
              {:else}
                <Upload size={24} class="text-muted mx-auto mb-2" />
                <p class="text-sm text-muted">
                  {dragOver === 'proofOfAddress' ? 'Drop file here' : 'Click or drag Proof of Address here'}
                </p>
                <p class="text-xs text-dim mt-1">PDF, JPEG, or PNG — Max 10MB</p>
              {/if}
              <input type="file" class="hidden" accept=".pdf,.jpg,.jpeg,.png"
                     onchange={(e) => handleFileSelect('proofOfAddress', e)}
                     disabled={uploading !== null} />
            </label>
          {/if}

          <div class="flex justify-between">
            <button class="btn-ghost" onclick={prevStep}>Back</button>
            <button class="btn-gold flex items-center gap-1.5" onclick={nextStep} disabled={!proofUploaded}>
              Continue
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

      {:else if wizardStep === 5}
        <div class="glass-card p-6 space-y-5">
          <div>
            <h2 class="text-lg font-semibold text-primary">Bank Statement</h2>
            <p class="text-sm text-muted mt-1">
              Upload a recent bank statement (within 3 months) showing your name and address.
              This helps verify your financial identity.
            </p>
          </div>

          <div>
            <p class="stat-label block mb-2">Bank Statement</p>
            {#if bankStatementUploaded}
              <div class="flex items-center gap-3 p-4 rounded-xl border border-success-20 bg-success-3">
                <Check size={20} class="text-success" />
                <div class="flex-1">
                  <p class="text-sm text-primary">Bank Statement</p>
                  <p class="text-xs text-dim">
                    {kycData.documents.bankStatement === 'verified' ? 'Verified' : 'Under review'}
                  </p>
                </div>
                {#if kycData.documents.bankStatementKey}
                  <a href="/api/documents/{kycData.documents.bankStatementKey}" target="_blank" class="text-xs text-accent hover:text-accent-dark">View</a>
                {/if}
              </div>
            {:else}
              <label
                class="w-full p-8 rounded-xl border-2 border-dashed transition-colors text-center cursor-pointer block
                  {dragOver === 'bankStatement'
                    ? 'border-accent bg-accent-6'
                    : 'border-accent-15 hover:border-accent-30 bg-navy-800-30'}"
                ondragover={(e) => handleDragOver(e, 'bankStatement')}
                ondragleave={handleDragLeave}
                ondrop={(e) => handleDrop(e, 'bankStatement')}
              >
                {#if uploading === 'bankStatement'}
                  <div class="flex items-center justify-center gap-2">
                    <div class="loading-spinner-sm"></div>
                    <span class="text-sm text-muted">Uploading...</span>
                  </div>
                {:else}
                  <Upload size={24} class="text-muted mx-auto mb-2" />
                  <p class="text-sm text-muted">
                    {dragOver === 'bankStatement' ? 'Drop file here' : 'Click or drag Bank Statement here'}
                  </p>
                  <p class="text-xs text-dim mt-1">PDF, JPEG, or PNG — Max 10MB</p>
                {/if}
                <input type="file" class="hidden" accept=".pdf,.jpg,.jpeg,.png"
                       onchange={(e) => handleFileSelect('bankStatement', e)}
                       disabled={uploading !== null} />
              </label>
            {/if}
          </div>

          <div class="rounded-lg p-3 bg-accent-4 border border-accent-10">
            <p class="text-xs text-muted">
              <strong class="text-accent">Accepted documents:</strong>
              Bank statement, credit card statement, or investment account statement.
              Must show your full name, institution name, and be dated within the last 90 days.
            </p>
          </div>

          <div class="flex justify-between">
            <button class="btn-ghost" onclick={prevStep}>Back</button>
            <button class="btn-gold flex items-center gap-1.5" onclick={nextStep}
                    disabled={!bankStatementUploaded}>
              Continue
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

      {:else if wizardStep === 6}
        <div class="glass-card p-6 space-y-5">
          <div>
            <h2 class="text-lg font-semibold text-primary">Review & Submit</h2>
            <p class="text-sm text-muted mt-1">Please review your information before submitting. Verification typically takes 24-48 hours.</p>
          </div>

          <div>
            <h4 class="stat-label mb-3">Personal Information</h4>
            <div class="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p class="text-dim text-xs">Full Name</p>
                <p class="text-primary">{formName}</p>
              </div>
              <div>
                <p class="text-dim text-xs">Date of Birth</p>
                <p class="text-primary">{new Date(formDOB).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
              <div>
                <p class="text-dim text-xs">Nationality</p>
                <p class="text-primary">{formNationality}</p>
              </div>
              <div>
                <p class="text-dim text-xs">Address</p>
                <p class="text-primary">{buildAddressString(formStreet, formCity, formState, formPostalCode)}</p>
              </div>
            </div>
          </div>

          <div class="divider"></div>

          <div>
            <h4 class="stat-label mb-3">Uploaded Documents</h4>
            <div class="space-y-2">
              {#each [
                { label: 'Government ID (Front)', uploaded: idFrontUploaded, file: 'id_front_scan.jpg' },
                { label: 'Government ID (Back)', uploaded: idBackUploaded, file: 'id_back_scan.jpg' },
                { label: 'Selfie Verification', uploaded: selfieUploaded, file: 'selfie_verification.jpg' },
                { label: 'Proof of Address', uploaded: proofUploaded, file: 'utility_bill_march2026.pdf' },
                { label: 'Bank Statement', uploaded: bankStatementUploaded, file: 'bank_statement.pdf' }
              ] as doc}
                <div class="flex items-center justify-between text-sm py-2">
                  <span class="text-muted">{doc.label}</span>
                  <div class="flex items-center gap-1.5">
                    {#if doc.uploaded}
                      <Check size={14} class="text-success" />
                      <span class="text-xs font-mono text-success">{doc.file}</span>
                    {:else}
                      <AlertCircle size={14} class="text-danger" />
                      <span class="text-xs text-danger">Missing</span>
                    {/if}
                  </div>
                </div>
              {/each}
            </div>
          </div>

          <div class="divider"></div>

          <div class="rounded-lg p-3 bg-warning-5 border-l-[3px] border-l-warning">
            <div class="flex items-start gap-2">
              <AlertTriangle size={16} class="text-warn flex-shrink-0 mt-0.5" />
              <div>
                <p class="text-sm text-secondary">By submitting, you confirm that all information provided is accurate and the documents are authentic.</p>
                <p class="text-xs text-muted mt-1">False information may result in account suspension.</p>
              </div>
            </div>
          </div>

          <div class="flex justify-between">
            <button class="btn-ghost" onclick={prevStep}>Back</button>
            {#if showPaymentStep}
              <button class="btn-gold flex items-center gap-1.5" onclick={() => (wizardStep = 7)}>
                Continue to Payment Method
                <ChevronRight size={16} />
              </button>
            {:else}
              <button class="btn-gold flex items-center gap-1.5" onclick={completeVerification}>
                <ShieldCheck size={16} />
                Submit Verification
              </button>
            {/if}
          </div>
        </div>

      {:else if wizardStep === 7 && showPaymentStep}
        <div class="glass-card p-6 space-y-5">
          <div>
            <h2 class="text-lg font-semibold text-primary">Payment Method</h2>
            <p class="text-sm text-muted mt-1">Add a payment method to complete Tier 3 verification and unlock full platform access.</p>
          </div>

          <div class="space-y-4">
            <div>
              <label for="wiz-pm-bank" class="stat-label block mb-1.5">Bank Name</label>
              <input id="wiz-pm-bank" type="text" class="input-dark w-full text-sm" placeholder="e.g., Chase, HSBC, Deutsche Bank" bind:value={paymentBankName} />
            </div>
            <div>
              <label for="wiz-pm-holder" class="stat-label block mb-1.5">Card Holder Name</label>
              <input id="wiz-pm-holder" type="text" class="input-dark w-full text-sm" placeholder="Name as it appears on the card" bind:value={paymentCardHolder} />
            </div>
            <div>
              <label for="wiz-pm-number" class="stat-label block mb-1.5">Card / Account Number</label>
              <CardNumberInput id="wiz-pm-number" bind:value={paymentCardNumber} />
            </div>
          </div>

          <div class="flex justify-between">
            <button class="btn-ghost" onclick={prevStep}>Back</button>
            <button
              class="btn-gold flex items-center gap-1.5"
              disabled={submittingPayment || !paymentBankName || !paymentCardHolder || !paymentCardNumber}
              onclick={async () => {
                await submitPaymentMethod();
                await completeVerification();
              }}
            >
              <ShieldCheck size={16} />
              {submittingPayment ? 'Submitting...' : 'Submit Verification'}
            </button>
          </div>
        </div>

      {:else if wizardStep === successStep}
        <div class="glass-card p-8 text-center space-y-5">
          <div class="w-20 h-20 rounded-full bg-success-12 flex items-center justify-center mx-auto">
            <ShieldCheck size={40} class="text-success" />
          </div>
          <h2 class="font-display text-2xl font-bold text-primary">Verification Submitted</h2>
          <p class="text-muted max-w-md mx-auto">
            Your documents have been submitted for review. Verification typically takes 24-48 hours.
            We'll notify you by email once your account has been upgraded.
          </p>

          <div class="glass-card-static p-4 max-w-sm mx-auto">
            <div class="space-y-2 text-sm">
              <div class="flex justify-between">
                <span class="text-muted">Submitted</span>
                <span class="text-primary">{new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-muted">Expected Review</span>
                <span class="text-primary">24-48 hours</span>
              </div>
              <div class="flex justify-between">
                <span class="text-muted">Upgrading to</span>
                <span class="text-accent font-semibold">Tier 3 — Advanced</span>
              </div>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <button class="btn-gold-outline" onclick={() => showVerificationWizard = false}>
              Return to KYC Overview
            </button>
            <a href="/dashboard" class="btn-gold">
              Go to Dashboard
            </a>
          </div>
        </div>
      {/if}
    </div>
  </div>

{:else}
  <!-- KYC OVERVIEW -->
  <div class="space-y-6">
    <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">KYC Verification</h1>

    <!-- Status Banner -->
    <div class="glass-card p-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <div class="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0"
            style="background: {kycData.status === 'verified' ? 'var(--color-sage-12)' : kycData.status === 'pending' ? 'var(--color-warning-12)' : 'var(--color-muted-12)'};">
            {#if kycData.status === 'verified'}
              <ShieldCheck size={30} class="text-success" />
            {:else if kycData.status === 'pending'}
              <Clock size={30} class="text-warn" />
            {:else}
              <Shield size={30} class="text-muted" />
            {/if}
          </div>
          <div>
            <h2 class="text-lg font-semibold text-primary">
              {kycData.status === 'verified' ? 'Identity Verified' : kycData.status === 'pending' ? 'Verification Pending' : 'Verification Required'}
            </h2>
            <p class="text-sm text-muted mt-0.5">
              Current Level: <span class="text-accent font-semibold">Tier {kycData.currentTier} — {currentTierData.name}</span>
            </p>
          </div>
        </div>
        {#if nextTierData}
          <div class="text-right">
            <p class="text-xs text-muted">Next level</p>
            <p class="text-sm font-semibold text-primary">Tier {nextTierData.tier} — {nextTierData.name}</p>
          </div>
        {/if}
      </div>
    </div>

    <!-- Tier Progress -->
    <div class="glass-card p-6">
      <h3 class="text-base font-semibold text-primary mb-6">Verification Tiers</h3>

      <div class="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {#each kycTiers as tier}
          {@const isComplete = kycData.currentTier >= tier.tier}
          {@const isCurrent = kycData.currentTier === tier.tier}
          <div class="p-4 rounded-xl border transition-all {isCurrent ? 'border-accent-30 bg-accent-4' : isComplete ? 'border-success-20 bg-success-3' : 'border-white-5 bg-navy-800-40'}">

            <div class="flex items-center gap-2 mb-3">
              <div class="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold {isComplete ? 'bg-success-15 text-success' : 'bg-muted-10 text-muted'}">
                {#if isComplete && !isCurrent}
                  <Check size={16} />
                {:else}
                  {tier.tier}
                {/if}
              </div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2">
                  <p class="text-sm font-semibold {isComplete ? 'text-primary' : 'text-muted'} truncate">{tier.name}</p>
                  {#if isCurrent}
                    <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-accent text-inverse flex-shrink-0">
                      Current
                    </span>
                  {/if}
                </div>
              </div>
            </div>

            <div class="space-y-1.5 mb-3">
              {#each tier.requirements as req}
                <p class="text-xs text-muted flex items-center gap-1.5">
                  {#if isComplete}
                    <Check size={12} class="text-success flex-shrink-0" />
                  {:else}
                    <span class="w-3 h-3 rounded-full border border-muted-strong flex-shrink-0"></span>
                  {/if}
                  {req}
                </p>
              {/each}
            </div>

            <div class="divider my-3"></div>

            <div class="space-y-1">
              <div class="flex justify-between text-xs">
                <span class="text-dim">Daily limit</span>
                <span class="text-primary font-mono">{tier.limits.dailyWithdrawal}</span>
              </div>
              <div class="flex justify-between text-xs">
                <span class="text-dim">Fiat On/Off</span>
                <span class="{tier.limits.fiatOnRamp ? 'text-success' : 'text-danger'}">{tier.limits.fiatOnRamp ? 'Yes' : 'No'}</span>
              </div>
              <div class="flex justify-between text-xs">
                <span class="text-dim">Staking</span>
                <span class="{tier.limits.staking ? 'text-success' : 'text-danger'}">{tier.limits.staking ? 'Yes' : 'No'}</span>
              </div>
            </div>
          </div>
        {/each}
      </div>
    </div>

    <!-- Documents -->
    <div class="glass-card p-6">
      <h3 class="text-base font-semibold text-primary mb-6">Verification Documents</h3>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {#each docs as doc}
          <div class="flex items-start gap-4 p-4 rounded-xl border border-white-5 bg-navy-800-30">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style="background: {getDocStatusColor(doc.status)}10;">
              <doc.icon size={20} style="color: {getDocStatusColor(doc.status)};" />
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2">
                <p class="text-sm font-semibold text-primary">{doc.label}</p>
                <div class="flex items-center gap-1.5 flex-shrink-0">
                  {#if doc.status === 'verified'}
                    <Check size={14} style="color: {getDocStatusColor(doc.status)};" />
                  {:else if doc.status === 'uploaded'}
                    <Clock size={14} style="color: {getDocStatusColor(doc.status)};" />
                  {:else if doc.status === 'rejected'}
                    <X size={14} style="color: {getDocStatusColor(doc.status)};" />
                  {:else}
                    <Upload size={14} style="color: {getDocStatusColor(doc.status)};" />
                  {/if}
                  <span class="text-xs font-medium" style="color: {getDocStatusColor(doc.status)};">
                    {getDocStatusLabel(doc.status)}
                  </span>
                </div>
              </div>
              <p class="text-xs text-dim mt-1">{doc.description}</p>

              {#if doc.key === 'paymentMethod'}
                {#if kycData.paymentMethod?.completed}
                  <span class="text-success text-sm mt-3 inline-block">Submitted</span>
                {:else}
                  <button
                    class="btn-gold-outline text-xs mt-3 !py-1.5 !px-3 flex items-center gap-1.5"
                    onclick={() => startVerification(7)}
                  >
                    <CreditCard size={12} />
                    Add Payment Method
                  </button>
                {/if}
              {:else if doc.status === 'not-uploaded' || doc.status === 'rejected'}
                <button
                  class="btn-gold-outline text-xs mt-3 !py-1.5 !px-3 flex items-center gap-1.5"
                  onclick={() => startVerification(
                    doc.key === 'bankStatement' ? 5 :
                    doc.key === 'proofOfAddress' ? 4 :
                    doc.key === 'selfie' ? 3 : 2
                  )}
                >
                  <Upload size={12} />
                  {doc.status === 'rejected' ? 'Re-upload' : 'Upload'}
                </button>
              {/if}
            </div>
          </div>
        {/each}
      </div>
    </div>

    <!-- Personal Information -->
    <div class="glass-card p-6">
      <div class="flex items-center justify-between mb-6">
        <h3 class="text-base font-semibold text-primary">Personal Information</h3>
        {#if kycData.personalInfo.completed}
          <span class="flex items-center gap-1.5 text-xs font-medium text-success">
            <Check size={14} />
            Completed
          </span>
        {/if}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {#each personalFields as field}
          <div>
            <p class="stat-label mb-1">{field.label}</p>
            <p class="text-sm text-primary">{field.value}</p>
          </div>
        {/each}
      </div>
    </div>

    <!-- Upgrade CTA -->
    {#if nextTierData}
      <div class="glass-card p-6">
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 class="text-base font-semibold text-primary">Upgrade to Tier {nextTierData.tier} — {nextTierData.name}</h3>
            <p class="text-sm text-muted mt-1">
              Unlock {nextTierData.limits.dailyWithdrawal} daily withdrawals
              {#if nextTierData.tier === 3}
                and unlimited trading
              {/if}
            </p>
          </div>
          {#if data.kyc?.status === 'pending'}
            <div class="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-warning-6 border border-warning-15">
              <div class="w-2 h-2 rounded-full bg-warning animate-pulse"></div>
              <span class="text-sm text-warn">Verification in progress — we'll notify you when it's reviewed</span>
            </div>
          {:else}
            <button class="btn-gold text-sm flex-shrink-0 flex items-center gap-1.5" onclick={() => startVerification(showPaymentStep ? 7 : 1)}>
              <ShieldCheck size={16} />
              Start Verification
            </button>
          {/if}
        </div>
      </div>
    {/if}

  </div>
{/if}

<style>
  .loading-spinner-sm {
    width: 16px;
    height: 16px;
    border: 2px solid var(--color-gold-15);
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }
</style>
