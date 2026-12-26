function coverPath(valley: number): string {
	const step = Math.PI / 12;
	const handle = (4 / 3) * Math.tan(step / 4);
	function point(i: number, direction = 0): string {
		const angle = i * step;
		const radius = i % 2 ? valley : 0.5;
		const x = radius * Math.cos(angle);
		const y = radius * Math.sin(angle);
		return `${(0.5 + x - direction * handle * y).toFixed(4)} ${(0.5 + y + direction * handle * x).toFixed(4)}`;
	}
	let path = `M${point(0)}`;
	for (let i = 0; i < 24; i++) {
		path += `C${point(i, 1)} ${point(i + 1, -1)} ${point(i + 1)}`;
	}
	return `${path}Z`;
}

export const musicSidebarStylus: string = `
.music-header-action
	display: grid
	place-items: center
	width: 2.5rem
	height: 2.5rem
	border-radius: 50%
	color: var(--on-surface-variant)
	font-size: 1.25rem
	transition: background-color var(--m3e-duration-short) var(--m3e-easing-standard), border-radius var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate)
	&[hidden]
		display: none

.music-lyrics-toggle[aria-expanded="true"], .music-player__controls .music-player__playlist-toggle[aria-expanded="true"]
	border-radius: var(--shape-corner-m)
	background: var(--secondary-container)
	color: var(--on-secondary-container)

.music-player
	min-width: 0
	display: flex
	flex-direction: column
	gap: var(--m3e-space-1)
	color: var(--on-surface)

	&__track
		display: grid
		grid-template-columns: 3.25rem minmax(0, 1fr)
		align-items: center
		gap: var(--m3e-space-1) var(--m3e-space-3)
		min-width: 0

	&__cover
		position: relative
		width: 3.25rem
		height: 3.25rem
		display: block
		padding: 0
		border: 0
		border-radius: 0
		background: transparent
		color: var(--on-secondary-container)
		overflow: hidden

		&[data-clickable]
			cursor: pointer
			overflow: visible
			border-radius: var(--shape-corner-full)
			-webkit-tap-highlight-color: transparent

			&:focus-visible
				outline: 2px solid var(--primary)
				outline-offset: 2px

	&__cover-inner
		position: absolute
		inset: 0
		overflow: hidden
		background: var(--secondary-container)
		color: var(--on-secondary-container)
		mask-image: var(--music-disc-mask, none)
		-webkit-mask-image: var(--music-disc-mask, none)

	&__cover-overlay
		position: absolute
		inset: 0
		z-index: 2
		display: grid
		place-items: center
		pointer-events: none
		background-color: unquote('rgba(0, 0, 0, 0.3)')
		opacity: var(--music-cover-feedback, 0)
		transition: opacity var(--m3e-duration-medium) var(--m3e-easing-standard), background-color var(--m3e-duration-medium) var(--m3e-easing-standard)

		> svg
			width: 1.5rem
			height: 1.5rem
			color: #fff
			transform: scale(calc(0.9 + var(--music-cover-feedback, 0) * 0.1))
			transition: transform var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate)

	&__cover-media
		position: absolute
		inset: 0
		z-index: 0
		display: grid
		place-items: center
		background: var(--secondary-container)
		transform-origin: 50% 50%

		> svg
			width: 1.5rem
			height: 1.5rem

		img
			width: 100%
			height: 100%
			object-fit: cover

	&__disc-ring
		position: absolute
		inset: 18%
		z-index: 1
		box-sizing: border-box
		border: 1px solid unquote('rgb(0 0 0 / 0.32)')
		border-radius: var(--shape-corner-full)
		opacity: 0
		pointer-events: none
		transition: opacity var(--m3e-duration-long) var(--m3e-easing-standard)

	&__disc-hole
		r: 0px
		transition: r var(--m3e-duration-long) var(--m3e-easing-standard)

	&__clip
		position: absolute

		path, rect
			transform-origin: 0.5px 0.5px
			transition-duration: var(--m3e-duration-long)
			transition-timing-function: var(--m3e-easing-standard)

		&[data-cover-effect="rotating-cookie"] path
			d: unquote('path("${coverPath(0.5)}")')
			transition-property: d
			animation: music-cookie-spin 30s linear infinite paused

		&[data-cover-effect="swaying-square"] rect
			transition-property: rx, x, y, width, height
			animation: music-square-sway 8s cubic-bezier(0.37, 0, 0.63, 1) -2s infinite paused

		&[data-cover-effect="rounded-square"] rect,
		&[data-cover-effect="circle"] path,
		&[data-cover-effect="disc"] path,
		&[data-cover-effect="slanted"] path
			transition: none
			animation: none

		&--playing[data-cover-effect="rotating-cookie"] path
			d: unquote('path("${coverPath(0.451)}")')
			animation-play-state: running

		&--playing[data-cover-effect="swaying-square"] rect
			x: 0.05px
			y: 0.05px
			width: 0.9px
			height: 0.9px
			rx: 0.16px
			animation-play-state: running

	&__clip--playing .music-player__disc-hole
		r: 0.03px

	&__metadata
		min-width: 0
		display: flex
		flex-direction: column
		gap: var(--m3e-space-1)

		strong,
		span
			overflow: hidden
			text-overflow: ellipsis
			white-space: nowrap

		strong
			font: var(--m3e-type-title-medium)

		span
			font: var(--m3e-type-body-small)
			color: var(--on-surface-variant)

	&__submeta
		grid-column: 1 / -1
		display: flex
		justify-content: space-between
		align-items: center

	&__time-display
		display: inline-flex
		align-items: center
		gap: var(--m3e-space-1)
		font: var(--m3e-type-label-small)
		font-variant-numeric: tabular-nums
		color: var(--on-surface-variant)

	&__time-separator
		opacity: 0.5

	&__volume-inline
		display: flex
		align-items: center
		gap: var(--m3e-space-1)

		.m3-icon-button
			color: var(--on-surface-variant)

			&:hover
				color: var(--primary)

			&__icon
				font-size: 1rem

	&__volume-slider-wrap
		position: relative
		width: 5rem
		height: 2rem
		display: flex
		align-items: center

	&__volume-slider
		appearance: none
		-webkit-appearance: none
		width: 100%
		height: 100%
		box-sizing: border-box
		margin: 0
		padding: 0
		border: none
		border-radius: var(--shape-corner-full)
		background: linear-gradient(to right, var(--primary) 0%, var(--primary) var(--vol-pct, 70%), var(--surface-container-highest) var(--vol-pct, 70%), var(--surface-container-highest) 100%) center / 100% 0.25rem no-repeat
		cursor: pointer
		outline: none

		&::-webkit-slider-runnable-track
			appearance: none
			-webkit-appearance: none
			height: 0.25rem
			border-radius: var(--shape-corner-full)
			background: transparent
			border: none

		&::-webkit-slider-thumb
			appearance: none
			-webkit-appearance: none
			width: 0.75rem
			height: 0.75rem
			margin-top: -0.25rem
			border: none
			border-radius: var(--shape-corner-full)
			background: var(--primary)
			box-shadow: 0 0 0 1px var(--surface-container-lowest)
			transition: transform var(--m3e-duration-short) var(--m3e-easing-standard)

			&:hover
				transform: scale(1.3)

		&::-moz-range-track
			height: 0.25rem
			border-radius: var(--shape-corner-full)
			background: transparent
			border: none

		&::-moz-range-progress
			height: 0.25rem
			border-radius: var(--shape-corner-full)
			background: var(--primary)

		&::-moz-range-thumb
			width: 0.75rem
			height: 0.75rem
			border: none
			border-radius: var(--shape-corner-full)
			background: var(--primary)
			box-shadow: 0 0 0 1px var(--surface-container-lowest)
			transition: transform var(--m3e-duration-short) var(--m3e-easing-standard)

			&:hover
				transform: scale(1.3)

		&:focus-visible
			outline: 2px solid var(--primary)
			outline-offset: 2px

		&:disabled
			cursor: default
			opacity: 0.38

	&__playlist-item time
		font: var(--m3e-type-label-small)
		font-variant-numeric: tabular-nums
		color: var(--on-surface-variant)

	&__progress
		display: flex
		flex-direction: column
		gap: var(--m3e-space-1)

	&__progress-control
		position: relative
		width: 100%
		height: 2rem
		display: flex
		align-items: center
		touch-action: pan-y

		.m3-progress
			position: relative
			z-index: 0
			width: 100%
			max-width: none
			pointer-events: none

		.m3-progress--wavy
			height: 10px
			overflow: visible

			.m3-progress__wavy-track,
			.m3-progress__wavy-active,
			.m3-progress__wavy-wave
				width: 100%

		input
			appearance: none
			-webkit-appearance: none
			position: absolute
			inset: 0
			z-index: 2
			width: 100%
			height: 100%
			margin: 0
			padding: 0
			border: none
			background: transparent !important
			opacity: 0
			cursor: pointer
			accent-color: transparent

			&::-webkit-slider-runnable-track
				appearance: none
				-webkit-appearance: none
				background: transparent !important
				border: none
				height: 100%

			&::-webkit-slider-thumb
				appearance: none
				-webkit-appearance: none
				opacity: 0
				width: 1.25rem
				height: 1.25rem
				background: transparent !important
				border: none
				box-shadow: none

			&::-moz-range-track
				background: transparent !important
				border: none
				height: 100%

			&::-moz-range-thumb
				opacity: 0
				width: 1.25rem
				height: 1.25rem
				background: transparent !important
				border: none
				box-shadow: none

			&:disabled
				cursor: default

		&:has(input:focus-visible)
			outline: 2px solid var(--primary)
			outline-offset: 2px
			border-radius: var(--shape-corner-s)

	&__controls
		display: flex
		justify-content: space-between
		align-items: center
		padding: 0 0.25rem

		.m3-icon-button
			color: var(--on-surface-variant)

			&:hover:not(:disabled)
				color: var(--primary)

			&--filled
				color: var(--on-primary)

				&:hover:not(:disabled)
					color: var(--on-primary)

	&__drawer
		--music-drawer-height: 12rem
		position: relative
		height: 0
		max-height: var(--music-drawer-height)
		overflow: clip
		transition: height var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate)
		&[data-open="true"]
			height: var(--music-drawer-height)

	&__panel
		position: absolute
		inset: 0
		overflow: hidden
		transition: opacity var(--m3e-duration-short) var(--m3e-easing-standard)
		&[aria-hidden="true"]
			opacity: 0
			pointer-events: none

	&__playlist
		list-style: none
		max-height: var(--music-drawer-height)
		display: flex
		flex-direction: column
		gap: var(--m3e-space-1)
		margin: 0
		padding: 0.25rem 0 0
		overflow-y: auto
		overscroll-behavior: contain
		scrollbar-width: none
		&::-webkit-scrollbar
			display: none

	&__playlist-item
		width: 100%
		min-height: 3rem
		display: grid
		grid-template-columns: 1.5rem minmax(0, 1fr) auto
		align-items: center
		gap: 0.5rem
		padding: 0.375rem 0.5rem
		border: none
		border-radius: var(--shape-corner-s)
		background: transparent
		color: var(--on-surface)
		text-align: left
		cursor: pointer
		--m3e-state-color: var(--on-surface)

		&--current
			background: var(--secondary-container)
			color: var(--on-secondary-container)
			--m3e-state-color: var(--on-secondary-container)

	&__playlist-index
		display: grid
		place-items: center
		font: var(--m3e-type-label-medium)
		font-variant-numeric: tabular-nums
		text-align: center

		> svg
			width: 1.125rem
			height: 1.125rem

	&__playlist-copy
		min-width: 0
		display: flex
		flex-direction: column

		strong,
		span
			overflow: hidden
			text-overflow: ellipsis
			white-space: nowrap

		strong
			font: var(--m3e-type-body-medium)

		span
			font: var(--m3e-type-body-small)
			opacity: 0.75

	&__empty,
	&__error
		margin: 0
		padding: 0.75rem
		border-radius: var(--shape-corner-s)
		font: var(--m3e-type-body-medium)

	&__empty
		background: var(--surface-container)
		color: var(--on-surface-variant)
		text-align: center

	&__error
		background: var(--error-container)
		color: var(--on-error-container)

@media (pointer: coarse)
	.music-player
		&__volume-slider-wrap,
		&__volume-inline .m3-icon-button
			height: 3rem

		&__volume-inline .m3-icon-button
			width: 3rem

		&__progress-control
			height: 3rem

		&__controls
			max-width: 22rem
			width: 100%
			margin: 0 auto
			.m3-icon-button
				min-width: 3rem
				min-height: 3rem

@keyframes music-square-sway
	0%, 100%
		transform: rotate(-10deg)
	50%
		transform: rotate(10deg)

@keyframes music-cookie-spin
	to
		transform: rotate(1turn)

@keyframes music-disc-spin
	to
		transform: rotate(1turn)

.music-player__cover[data-clickable]:focus-visible,
.music-player__cover[data-clickable]:active,
.music-player__cover[data-clickable][data-pressed]
	--music-cover-feedback: 1

@media (hover: hover)
	.music-player__cover[data-clickable]:hover
		--music-cover-feedback: 1

.music-player__cover[data-clickable]:active .music-player__cover-overlay,
.music-player__cover[data-clickable][data-pressed] .music-player__cover-overlay
	background-color: unquote('rgba(0, 0, 0, 0.5)')

.music-player__cover[data-cover-effect="disc"] .music-player__cover-media
	animation: music-disc-spin 20s linear infinite paused

.music-player__cover[data-cover-effect="disc"] .music-player__disc-ring
	opacity: 0

.music-player__cover[data-cover-effect="disc"].music-player__cover--playing .music-player__cover-media
	animation-play-state: running

.music-player__cover[data-cover-effect="disc"].music-player__cover--playing .music-player__disc-ring
	opacity: 1

html.motion-reduced .music-player__clip[data-cover-effect] :is(path, rect),
html.motion-reduced .music-player__disc-hole,
html.motion-reduced .music-player__cover-overlay,
html.motion-reduced .music-player__cover-overlay > svg,
html.motion-reduced .music-player__cover[data-cover-effect] .music-player__cover-media
	animation: none
	transition: none

@media (prefers-reduced-motion: reduce)
	.music-player__clip[data-cover-effect] :is(path, rect),
	.music-player__disc-hole,
	.music-player__cover-overlay,
	.music-player__cover-overlay > svg,
	.music-player__cover[data-cover-effect] .music-player__cover-media
		animation: none
		transition: none
`;
