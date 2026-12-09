<script lang="ts">
	import logo from '$lib/assets/OniQuestAdvisorLogo.webp';
</script>

<!-- The asset is the maintainer's coloured mark as drawn — black ink on opaque fills, true
     transparency around it (scripts/processLogo.mjs --as-is --webp) — floating on the borderless
     .logo-pool fade. The glow is the old title's sky hue deepened to sky-700: at sky-400 the halo
     was bright enough to compete with the key art instead of separating the mark from it.
     Full-width, so it glides with the viewport. -->
<div class="logo-pool w-full px-2 py-6">
	<h1 class="sr-only">Oni Quest Advisor</h1>
	<img src={logo} alt="" class="w-full object-contain drop-shadow-[0_0_18px_rgba(3,105,161,0.6)]" />
</div>
