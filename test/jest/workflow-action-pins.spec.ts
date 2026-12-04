import * as fs from 'fs';
import * as path from 'path';

const workflowsDir = path.join(__dirname, '../../.github/workflows');
const workflowFiles = fs
    .readdirSync(workflowsDir)
    .filter(file => /\.ya?ml$/.test(file));

describe('GitHub Actions workflow pins', () => {
    it('finds the workflow files', () => {
        expect(workflowFiles.length).toBeGreaterThan(0);
    });

    it.each(workflowFiles)(
        '%s pins every action and shared workflow to a commit SHA',
        file => {
            const workflow = fs.readFileSync(path.join(workflowsDir, file), 'utf8');
            const refs = workflow.match(/^\s*(?:-\s+)?uses:\s*\S+/gm) || [];
            const unpinned = refs.filter(
                ref => !/uses:\s*\.\//.test(ref) && !/@[0-9a-f]{40}$/.test(ref)
            );
            expect(unpinned).toEqual([]);
        }
    );
});
