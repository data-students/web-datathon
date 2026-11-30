// The activities list: the Data Missions board and each person's progress.
import { accounts, common, ramp, summarize, thresholds, userIndex } from './lib/common.js';
import { MISSIONS, missions, think } from './lib/screens.js';

export const options = { ...common, scenarios: { missions: ramp() }, thresholds: thresholds(['read'], MISSIONS) };
export const setup = () => accounts();

export default function (data) {
	const i = userIndex();
	missions(i, data.tokens[i]);
	think();
}
export const handleSummary = summarize('03-missions');
