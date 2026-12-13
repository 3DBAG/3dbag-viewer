import { createAgent, registerTools } from '@ui-sdk/vue/agent';

export function initViewerAgent() {

	const agent = createAgent();
	const unregister = registerTools( agent, {
		allow: step => ! step.confirm
	} );
	return { agent, unregister };

}
