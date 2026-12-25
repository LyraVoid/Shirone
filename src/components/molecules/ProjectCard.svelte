<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { reveal } from "@utils/motion";
import type { ProjectItem, ProjectPhase } from "@/types/projectsConfig";

let { project, delay = 0 }: { project: ProjectItem; delay?: number } = $props();

let coverFailed = $state(false);

const phaseMeta: Record<ProjectPhase, { key: I18nKey; icon: string }> = {
	shipped: {
		key: I18nKey.projectPhaseShipped,
		icon: "material-symbols:check-circle-outline-rounded",
	},
	building: {
		key: I18nKey.projectPhaseBuilding,
		icon: "material-symbols:construction-rounded",
	},
	exploring: {
		key: I18nKey.projectPhaseExploring,
		icon: "material-symbols:explore-outline-rounded",
	},
};

const phase = $derived(phaseMeta[project.phase]);
const showCover = $derived(Boolean(project.cover) && !coverFailed);

// The page pre-lays out the grid before hydration and marks it with
// data-ssr-shown (see pages/projects.astro). Those cards are already on screen,
// so replaying the entrance animation would hide them and fade them in
// again. Grids rebuilt by filtering or search are not marked and animate.
function revealCard(node: HTMLElement, params: { delay: number }) {
	if (node.parentElement?.hasAttribute("data-ssr-shown")) return;
	return reveal(node, params);
}
</script>

{#snippet coverImage()}
	<img
		src={project.cover}
		alt={project.coverAlt ?? project.title}
		loading="lazy"
		decoding="async"
		onerror={() => (coverFailed = true)}
	/>
{/snippet}

<article
	class={`collection-card project-card ${showCover ? "project-card--with-cover" : "project-card--without-cover"} ${project.featured ? "project-card--featured" : ""}`}
	data-project={project.key}
	use:revealCard={{ delay }}
>
	{#if showCover}
		{#if project.website}
			<a
				class="project-card__cover collection-card__media"
				href={project.website}
				target="_blank"
				rel="noopener noreferrer"
				aria-label={`${project.title} · ${i18n(I18nKey.projectVisit)}`}
			>
				{@render coverImage()}
			</a>
		{:else}
			<div class="project-card__cover collection-card__media">
				{@render coverImage()}
			</div>
		{/if}
	{/if}

	<div class="project-card__body collection-card__body">
		<div class="project-card__header collection-card__header">
			{#if !showCover}
				<span class="project-card__icon collection-card__icon" aria-hidden="true">
					<Icon icon={project.icon ?? "material-symbols:deployed-code-outline-rounded"} />
				</span>
			{/if}

			<div class="collection-card__heading">
				<h2 class="project-card__title">{project.title}</h2>
				<div class="collection-card__subtitle">
					{#if project.year}
						<span class="project-card__year">{project.year}</span>
					{/if}
					<span class="project-card__phase collection-card__status" data-phase={project.phase}>
						<Icon icon={phase.icon} aria-hidden="true" />
						{i18n(phase.key)}
					</span>
				</div>
			</div>
			{#if project.featured}
				<span class="project-card__featured-badge collection-card__featured" title={i18n(I18nKey.pinned)}>
					<Icon icon="material-symbols:star-rounded" aria-hidden="true" />
					<span class="sr-only">{i18n(I18nKey.pinned)}</span>
				</span>
			{/if}
		</div>

		<p class="project-card__summary">{project.summary}</p>

		{#if project.technologies.length > 0}
			<ul
				class="project-card__technologies collection-card__row"
				aria-label={i18n(I18nKey.projectTechnologies)}
			>
				{#each project.technologies as technology (technology)}
					<li class="collection-card__tag">{technology}</li>
				{/each}
			</ul>
		{/if}

		{#if project.website || project.repository}
			<div class="project-card__actions collection-card__row">
				{#if project.website}
					<Button
						variant="text"
						size="xsmall"
						icon="material-symbols:open-in-new-rounded"
						label={i18n(I18nKey.projectVisit)}
						href={project.website}
						target="_blank"
						rel="noopener noreferrer"
					/>
				{/if}
				{#if project.repository}
					<Button
						variant="text"
						size="xsmall"
						icon="fa7-brands:github"
						label={i18n(I18nKey.projectSource)}
						href={project.repository}
						target="_blank"
						rel="noopener noreferrer"
					/>
				{/if}
			</div>
		{/if}
	</div>
</article>

<style lang="stylus">
@import "../../styles/collection-card.styl"

.project-card
	&__cover img
		object-fit: cover
	&__technologies
		margin: 0
		padding: 0
		list-style: none
	&__actions
		justify-content: flex-end
	&--without-cover &__body
		display: grid
		grid-template-columns: minmax(0, 1fr) auto
		align-items: center
		> :not(.project-card__technologies, .project-card__actions)
			grid-column: 1 / -1
		@media (max-width: 27.5rem)
			grid-template-columns: minmax(0, 1fr)
</style>
