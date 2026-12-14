/** @jest-environment node */
import { getAudienceCandidates } from '../../src/audienceCandidates';

jest.mock('../../src/mp-instance.js', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        _RoktManager: {},
        Identity: { getAudienceCandidates: jest.fn((options, callback) => callback({ httpCode: 0, error: 'disabled' })) },
    })),
}));

it.each([
    ['full', '../../src/mparticle-instance-manager'],
    ['lean', '../../src/mparticle-lean'],
])('exposes the %s SDK facade and forwards options and callback to its instance', (_build, entry) => {
    jest.isolateModules(() => {
        const MParticleInstance = require('../../src/mp-instance.js').default;
        MParticleInstance.mockClear();
        const manager = require(entry).default;
        const options = { roktClickId: 'fixture-click' };
        const callback = jest.fn();

        manager.Identity.getAudienceCandidates(options, callback);

        expect(MParticleInstance).toHaveBeenCalledTimes(1);
        const instance = (MParticleInstance as jest.Mock).mock.results[0].value;
        expect(instance.Identity.getAudienceCandidates).toHaveBeenCalledWith(options, callback);
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'disabled' });
        expect(callback).toHaveBeenCalledTimes(1);
    });
});

it('reports disabled asynchronously outside a browser', async () => {
    const callback = jest.fn();
    const pending = getAudienceCandidates({ _Store: { isInitialized: true, configurationLoaded: true } } as any, {}, callback);
    expect(callback).not.toHaveBeenCalled();
    await pending;
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'disabled' });
});
