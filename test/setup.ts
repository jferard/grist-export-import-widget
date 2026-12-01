import sinon from 'sinon';

(globalThis as any).grist = {
    ready: sinon.stub(),
    docApi: sinon.stub(),
};
