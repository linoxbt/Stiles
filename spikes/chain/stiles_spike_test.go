// Runner for the Stiles Phase 0 chain spikes. scripts/spikes.sh copies this
// file into gno.land/pkg/integration of a gno checkout and runs it there, so
// the scripts run against an in-memory gno.land node.
package integration

import (
	"os"
	"path/filepath"
	"testing"

	gno_integration "github.com/gnolang/gno/gnovm/pkg/integration"
	"github.com/rogpeppe/go-internal/testscript"
	"github.com/stretchr/testify/require"
)

func TestStilesSpikes(t *testing.T) {
	root := os.Getenv("STILES_SPIKES")
	if root == "" {
		t.Skip("STILES_SPIKES not set")
	}
	p := gno_integration.NewTestingParams(t, filepath.Join(root, "chain", "testdata"))
	require.NoError(t, SetupGnolandTestscript(t, &p))

	orig := p.Setup
	p.Setup = func(env *testscript.Env) error {
		env.Values[envKeyExecCommand] = commandKindInMemory
		if orig != nil {
			if err := orig(env); err != nil {
				return err
			}
		}
		// Make the spike packages available as $WORK/spikes/{p,r}.
		for _, d := range []string{"p", "r"} {
			dst := filepath.Join(env.WorkDir, "spikes", d)
			if err := os.CopyFS(dst, os.DirFS(filepath.Join(root, d))); err != nil {
				return err
			}
		}
		return nil
	}
	testscript.RunT(tSeqShim{t}, p)
}
