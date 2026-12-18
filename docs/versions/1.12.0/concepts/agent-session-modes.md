# Agent session modes

`ezai-agent-session` lets two coding agents open on the same project, such as Claude Code
and Codex, work on one task together. The agent you ask first opens the session and leads.
The other one joins. The session runs in one of two modes, which you pick when you open it.

## 🔁 Turn mode (default)

The agents pass a single token through the `.shared-session/` folder. Only the agent that
holds the token may change the project, so only one of them works at a time.

<svg viewBox="0 0 680 520" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="turns-title" class="session-diagram">
  <title id="turns-title">Turn mode: one token passes between the two agents, and only the holder works</title>
  <defs>
    <marker id="turns-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker>
  </defs>
  <rect x="60" y="20" width="200" height="36" rx="8" class="lead"/>
  <text x="160" y="43" text-anchor="middle" class="label">Claude (main)</text>
  <rect x="420" y="20" width="200" height="36" rx="8" class="second"/>
  <text x="520" y="43" text-anchor="middle" class="label">Codex (assistant)</text>
  <line x1="160" y1="56" x2="160" y2="500" class="lifeline"/>
  <line x1="520" y1="56" x2="520" y2="500" class="lifeline"/>
  <rect x="110" y="72" width="100" height="28" rx="6" class="lead"/>
  <text x="160" y="91" text-anchor="middle" class="note">init</text>
  <line x1="518" y1="128" x2="164" y2="128" class="flow" marker-end="url(#turns-arrow)"/>
  <text x="340" y="122" text-anchor="middle" class="note">join</text>
  <line x1="162" y1="166" x2="516" y2="166" class="flow" marker-end="url(#turns-arrow)"/>
  <text x="340" y="160" text-anchor="middle" class="note">handoff plan (token →)</text>
  <line x1="518" y1="204" x2="164" y2="204" class="flow" marker-end="url(#turns-arrow)"/>
  <text x="340" y="198" text-anchor="middle" class="note">one revision (← token)</text>
  <line x1="162" y1="242" x2="516" y2="242" class="flow" marker-end="url(#turns-arrow)"/>
  <text x="340" y="236" text-anchor="middle" class="note">final plan (token →)</text>
  <rect x="440" y="258" width="160" height="44" rx="6" class="second"/>
  <text x="520" y="278" text-anchor="middle" class="label">works</text>
  <text x="520" y="294" text-anchor="middle" class="note">Claude waits</text>
  <line x1="518" y1="324" x2="164" y2="324" class="flow" marker-end="url(#turns-arrow)"/>
  <text x="340" y="318" text-anchor="middle" class="note">handoff (← token)</text>
  <rect x="80" y="340" width="160" height="44" rx="6" class="lead"/>
  <text x="160" y="360" text-anchor="middle" class="label">works</text>
  <text x="160" y="376" text-anchor="middle" class="note">Codex waits</text>
  <text x="340" y="404" text-anchor="middle" class="note">… more passes (30 at most) …</text>
  <line x1="518" y1="432" x2="164" y2="432" class="flow" marker-end="url(#turns-arrow)"/>
  <text x="340" y="426" text-anchor="middle" class="note">done (← token)</text>
  <rect x="80" y="448" width="160" height="36" rx="6" class="neutral"/>
  <text x="160" y="471" text-anchor="middle" class="note">summary, then close</text>
</svg>

Use it when the two agents' work touches the same files, or when one agent should review
the other's work step by step.

## ⚡ Parallel mode

The agents settle the plan with the token, as in turn mode. The lead agent then gives the
second agent a scope, a set of files such as `src/back/**`, and the token is retired. Both
agents then work at the same time:

- The second agent changes only files inside its scope.
- The lead agent owns everything else, including files the whole project shares such as
  `package.json`, lockfiles and configuration.
- They ask each other for changes through messages. A request left unanswered for
  10 minutes (configurable) comes back to you.
- At the end, the lead agent runs the full tests and build, gives you the summary and
  closes the session.

<svg viewBox="0 0 680 600" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="parallel-title" class="session-diagram">
  <title id="parallel-title">Parallel mode: the plan is settled with the token, then both agents work at the same time in their own scope</title>
  <defs>
    <marker id="parallel-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker>
  </defs>
  <rect x="60" y="20" width="200" height="36" rx="8" class="lead"/>
  <text x="160" y="43" text-anchor="middle" class="label">Claude (lead)</text>
  <rect x="420" y="20" width="200" height="36" rx="8" class="second"/>
  <text x="520" y="43" text-anchor="middle" class="label">Codex (second)</text>
  <line x1="160" y1="56" x2="160" y2="580" class="lifeline"/>
  <line x1="520" y1="56" x2="520" y2="580" class="lifeline"/>
  <rect x="20" y="68" width="640" height="118" rx="10" class="phase"/>
  <text x="36" y="88" class="note">Plan phase (with the token)</text>
  <rect x="80" y="96" width="160" height="26" rx="6" class="lead"/>
  <text x="160" y="114" text-anchor="middle" class="note">init --mode parallel</text>
  <line x1="518" y1="140" x2="164" y2="140" class="flow" marker-end="url(#parallel-arrow)"/>
  <text x="340" y="134" text-anchor="middle" class="note">join</text>
  <line x1="162" y1="172" x2="516" y2="172" class="flow" marker-end="url(#parallel-arrow)"/>
  <text x="340" y="166" text-anchor="middle" class="note">plan ⇄ one revision ⇄ final plan</text>
  <line x1="162" y1="214" x2="516" y2="214" class="flow" marker-end="url(#parallel-arrow)"/>
  <text x="340" y="208" text-anchor="middle" class="label">start --scope "src/back/**"</text>
  <text x="340" y="230" text-anchor="middle" class="note">the token is retired</text>
  <rect x="70" y="246" width="180" height="170" rx="8" class="lead"/>
  <text x="160" y="270" text-anchor="middle" class="label">works</text>
  <text x="160" y="290" text-anchor="middle" class="note">everything outside</text>
  <text x="160" y="308" text-anchor="middle" class="note">the second's scope,</text>
  <text x="160" y="326" text-anchor="middle" class="note">shared files included</text>
  <rect x="430" y="246" width="180" height="170" rx="8" class="second"/>
  <text x="520" y="270" text-anchor="middle" class="label">works</text>
  <text x="520" y="290" text-anchor="middle" class="note">only src/back/**</text>
  <text x="520" y="308" text-anchor="middle" class="note">check before editing</text>
  <text x="520" y="326" text-anchor="middle" class="note">reads inbox between steps</text>
  <line x1="428" y1="352" x2="254" y2="352" class="flow" marker-end="url(#parallel-arrow)"/>
  <text x="340" y="346" text-anchor="middle" class="note">request</text>
  <line x1="252" y1="388" x2="426" y2="388" class="flow" marker-end="url(#parallel-arrow)"/>
  <text x="340" y="382" text-anchor="middle" class="note">answer</text>
  <text x="340" y="438" text-anchor="middle" class="note">no answer after 10 min → comes back to you</text>
  <line x1="518" y1="472" x2="164" y2="472" class="flow" marker-end="url(#parallel-arrow)"/>
  <text x="340" y="466" text-anchor="middle" class="note">done --files (refused outside the scope)</text>
  <rect x="60" y="488" width="200" height="56" rx="6" class="neutral"/>
  <text x="160" y="510" text-anchor="middle" class="note">full tests and build</text>
  <text x="160" y="530" text-anchor="middle" class="note">summary, commit, close</text>
</svg>

Use it when the work splits into parts that touch different files, such as a front end
and a back end. When the parts share files, stay in turn mode.

## ⚖️ Comparison

|                          | Turn mode                             | Parallel mode                                           |
| :----------------------- | :------------------------------------ | :------------------------------------------------------ |
| Who works                | One agent at a time                   | Both at once, after the plan                            |
| What each agent may edit | Anything, while it holds the token    | The second: its scope; the lead: everything else        |
| How they talk            | A message with each pass of the token | Requests, answers and notes at any time                 |
| Who tests                | The agent holding the token           | Each its own scope; the lead runs everything at the end |
| Who commits and closes   | The main agent                        | The lead agent                                          |

Both rules are conventions the agents agree to keep, not locks. Nothing stops an agent
that ignores them, which is why every blocked state is reported to you rather than
worked around.

<style>
.session-diagram { width: 100%; max-width: 680px; height: auto; margin: 16px 0; }
.session-diagram .lead { fill: var(--vp-c-brand-soft); stroke: var(--vp-c-brand-1); }
.session-diagram .second { fill: var(--vp-c-green-soft); stroke: var(--vp-c-green-1); }
.session-diagram .neutral { fill: var(--vp-c-default-soft); stroke: var(--vp-c-divider); }
.session-diagram .phase { fill: var(--vp-c-default-soft); stroke: none; opacity: 0.6; }
.session-diagram .lifeline { stroke: var(--vp-c-divider); stroke-dasharray: 4 4; }
.session-diagram .flow { stroke: var(--vp-c-text-2); stroke-width: 1.5; }
.session-diagram .arrow-head { fill: var(--vp-c-text-2); }
.session-diagram .label { fill: var(--vp-c-text-1); font-size: 14px; font-weight: 600; }
.session-diagram .note { fill: var(--vp-c-text-2); font-size: 12px; }
</style>
