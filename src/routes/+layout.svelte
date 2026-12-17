<script lang="ts">
	import '../app.css';
	let { children } = $props();
</script>

<svelte:head>
	<title>LogMyChange — Personal Finance</title>
</svelte:head>

{@render children()}
