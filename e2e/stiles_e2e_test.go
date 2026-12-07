// Runner for the Stiles end-to-end demo. scripts/e2e.sh copies this
// file into gno.land/pkg/integration of a gno checkout and runs it there, so
// the scripts run against an in-memory gno.land node.
package integration

import (
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"

	gno_integration "github.com/gnolang/gno/gnovm/pkg/integration"
	"github.com/rogpeppe/go-internal/testscript"
	"github.com/stretchr/testify/require"
)

func TestStilesE2E(t *testing.T) {
	root := os.Getenv("STILES_ROOT")
	if root == "" {
		t.Skip("STILES_ROOT not set")
	}
	p := gno_integration.NewTestingParams(t, filepath.Join(root, "e2e", "testdata"))
	require.NoError(t, SetupGnolandTestscript(t, &p))

	orig := p.Setup
	p.Setup = func(env *testscript.Env) error {
		env.Values[envKeyExecCommand] = commandKindInMemory
		if orig != nil {
			if err := orig(env); err != nil {
				return err
			}
		}
		// Make the deployable Stiles packages available under $WORK/gno:
		// no tests, no filetests, no test-only harness.
		return copyDeployable(filepath.Join(root, "gno"), filepath.Join(env.WorkDir, "gno"))
	}
	testscript.RunT(tSeqShim{t}, p)
}

func copyDeployable(src, dst string) error {
	return filepath.WalkDir(src, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(src, path)
		if d.IsDir() {
			if d.Name() == "filetests" || strings.HasSuffix(rel, "testharness") {
				return filepath.SkipDir
			}
			return os.MkdirAll(filepath.Join(dst, rel), 0o755)
		}
		name := d.Name()
		if strings.HasSuffix(name, "_test.gno") || !(strings.HasSuffix(name, ".gno") || name == "gnomod.toml") {
			return nil
		}
		data, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		return os.WriteFile(filepath.Join(dst, rel), data, 0o644)
	})
}
