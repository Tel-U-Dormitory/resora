"""Exercise the POSIX release engine with local Docker, HTTPS and storage fixtures."""

import hashlib
import hmac
import os
import re
import signal
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
KEY = "10" * 32
SHAS = ["a" * 40, "b" * 40, "c" * 40, "d" * 40]


def digest(run, service):
    return "sha256:" + str(run * 2 + (1 if service == "web" else 2)) * 64


def manifest(run=1):
    return f"resora-release-v1 {SHAS[run]} {run} {digest(run, 'web')} {digest(run, 'server')}\n".encode()


def mock(tool, args):
    root = Path(os.environ["TEST_ROOT"])
    active_file = root / "active"
    active = active_file.read_text().strip() if active_file.exists() else ""
    retentions = root / "retention"
    with (root / "calls").open("a") as log:
        log.write(" ".join([tool, *args]) + "\n")
    faults = set(os.environ.get("FAULTS", "").split(","))
    if tool == "df":
        print("fs blocks used free capacity mounted")
        low = "LOW_DISK" in faults and args[-1] == str(root / "docker-data")
        print(f"fixture 22000000 1 {1000 if low else 19999999} 1% /")
    elif tool == "mv":
        if args[-1] == str(root / "state") and "BEFORE_COMMIT" in faults:
            os.kill(os.getppid(), signal.SIGTERM)
            sys.exit(1)
        subprocess.run(["/usr/bin/mv", *args], check=True)
        if args[-1] == str(root / "state") and "AFTER_COMMIT" in faults:
            os.kill(os.getppid(), signal.SIGTERM)
    elif tool == "curl":
        proof = sys.stdin.read().strip().split(": ", 1)[1]
        release = root / "releases" / active
        host = (release / "public-host").read_text().strip()
        match = re.fullmatch(r"https://" + re.escape(host) + r"/api/deployment-ready\?nonce=([0-9]{10}\.[0-9a-f]{64})", args[-1])
        assert match and "-k" not in args and "--insecure" not in args
        nonce = match.group(1)
        key = bytes.fromhex((release / ".private/production/smoke.key").read_text().strip())

        def sign(message):
            return hmac.new(key, message.encode(), hashlib.sha256).hexdigest()

        assert hmac.compare_digest(proof, sign(f"check:{nonce}"))
        sha, web, server = ((release / name).read_text().strip() for name in ("sha", "web.digest", "server.digest"))
        if "FAIL_ORIGIN" in faults and not active.startswith("0-"):
            sys.exit(60)
        if "FAIL_API" in faults and not active.startswith("0-"):
            sys.exit(22)
        proof = "0" * 64 if "FAIL_IDENTITY" in faults and not active.startswith("0-") else sign(f"ready:{nonce}:{sha}:{web}:{server}")
        print(proof + ":200", end="")
    elif tool == "ssh":
        (root / "ssh-args").write_text("\n".join(args))
        (root / "ssh-manifest").write_bytes(sys.stdin.buffer.read())
    elif args[0] == "network":
        print("coolify bridge local" if "BAD_NETWORK" not in faults else "other bridge local")
    elif args[0] == "info":
        print(root / "docker-data")
    elif args[0] == "pull":
        if "FAIL_PULL" in faults and "resora-server@" in args[1]:
            sys.exit(1)
        assert re.fullmatch(r"ghcr.io/tel-u-dormitory/resora-(web|server)@sha256:[0-9a-f]{64}", args[1])
    elif args[:2] == ["image", "inspect"]:
        value = args[2].split("@")[1]
        if "MISSING_OLD" in faults and value in (digest(0, "web"), digest(0, "server")):
            sys.exit(1)
        if "revision" in args[-1]:
            print("e" * 40 if "WRONG_LABEL" in faults else SHAS[(int(value[7]) - 1) // 2])
        elif "coolify.managed" in args[-1]:
            print("false" if "NO_IMAGE_EXCLUSION" in faults else "true")
        else:
            print(value)
    elif args[:2] == ["image", "rm"]:
        assert "--force" not in args
    elif args[0] == "create":
        name = args[args.index("--name") + 1]
        (retentions / name).write_text(args[-1].split("@")[1])
    elif args[0] == "rm":
        (retentions / args[1]).unlink()
    elif args[0] == "inspect":
        if args[1].startswith("resora-retain-"):
            print((retentions / args[1]).read_text())
        elif "Health.Status" in args[-1]:
            print("healthy")
        else:
            service = "web" if "-web-" in args[1] else "server"
            wrong = "DRIFT" in faults or ("WRONG_PAIR" in faults and not active.startswith("0-"))
            print("wrong" if wrong else (root / "releases" / active / f"{service}.digest").read_text().strip())
    elif args[0] == "ps":
        if "name=" in args[-1]:
            if (retentions / args[-1].removeprefix("name=^/").removesuffix("$")).exists():
                print("container")
        elif active:
            print("container")
    elif args[0] == "compose":
        release = Path(args[args.index("--project-directory") + 1])
        if "up" in args:
            assert "--no-build" in args and args[args.index("--pull") + 1] == "never"
            active_file.write_text(release.name)
            baseline = release.name.startswith("0-")
            if "INTERRUPT" in faults and not baseline:
                os.kill(os.getppid(), signal.SIGTERM)
                sys.exit(1)
            if "CRASH" in faults:
                os.kill(os.getppid(), signal.SIGKILL)
                sys.exit(1)
            if ("FAIL_UP" in faults and not baseline) or ("FAIL_RECOVERY" in faults and baseline):
                sys.exit(1)
        elif "down" in args:
            if "FAIL_DOWN" in faults:
                sys.exit(1)
            active_file.unlink(missing_ok=True)
        else:
            assert "config" in args and "--quiet" in args
    else:
        raise AssertionError(args)


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        # The engine rejects world-writable ancestors, including /tmp.
        temp = tempfile.TemporaryDirectory(prefix="resora-f2b-", dir=Path.home())
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.engine = self.copy("scripts/deploy-prod.sh", "engine")
        self.template = self.copy("docker-compose.prod.yml", "docker-compose.prod.yml")
        self.bin = self.root / "bin"
        self.bin.mkdir()
        (self.root / "retention").mkdir()
        (self.root / "docker-data").mkdir()
        self.runtime = self.root / ".private/production"
        self.runtime.mkdir(parents=True)
        for name in ("web.env", "server.env", "smoke.key"):
            path = self.runtime / name
            path.write_text(KEY + "\n" if name == "smoke.key" else "SYNTHETIC=1\n")
            path.chmod(0o600)
        mock_code = Path(__file__).read_text()
        for name in ("docker", "curl", "df", "mv", "ssh"):
            path = self.bin / name
            path.write_text(f"#!{sys.executable}\n" + mock_code)
            path.chmod(0o700)
        for name in ("sleep", "sync"):
            path = self.bin / name
            path.write_text("#!/bin/sh\nexit 0\n")
            path.chmod(0o700)
        self.env = {"PATH": f"{self.bin}:/usr/bin:/bin", "HOME": str(self.root), "TEST_ROOT": str(self.root)}

    def copy(self, src, dest):
        path = self.root / dest
        path.write_text((REPO / src).read_text())
        return path

    def engine_run(self, mode, payload=b"", faults="", *args):
        return subprocess.run(["/bin/bash", self.engine, mode, self.root, *args], input=payload,
                              capture_output=True, env={**self.env, "FAULTS": faults}, timeout=25)

    def assert_success(self, result):
        self.assertEqual(result.returncode, 0, result.stderr.decode())

    def bootstrap(self):
        self.assert_success(self.engine_run("bootstrap", manifest(0)))
        return self.state()[0]

    def state(self):
        return (self.root / "state").read_text().split()

    def calls(self):
        path = self.root / "calls"
        return path.read_text() if path.exists() else ""

    def test_digest_first_bootstrap_and_manual_rollback(self):
        (self.root / "public-host").write_text("resora-rehearsal.example\n")
        baseline = self.bootstrap()
        self.assertIn("https://resora-rehearsal.example/api/deployment-ready", self.calls())
        self.assertLess(self.calls().index("docker pull ghcr.io/tel-u-dormitory/resora-server@"), self.calls().index(" up "))
        self.assertEqual(self.state()[1:], ["-", "0"])
        self.assert_success(self.engine_run("deploy", manifest()))
        deployed = self.state()[0]
        self.assertEqual(self.state()[1:], [baseline, "1"])
        self.assert_success(self.engine_run("rollback"))
        self.assertEqual(self.state(), [baseline, deployed, "1"])
        self.assertIn(b"Stale", self.engine_run("deploy", manifest()).stderr)

    def test_missing_baseline_and_bad_manifest(self):
        self.assertIn(b"Bootstrap a verified baseline", self.engine_run("deploy", manifest()).stderr)
        for invalid in (b"", manifest() * 2, manifest() + b"\x00", b"X" * 300,
                        manifest().replace(b" 1 ", b" 01 "), manifest().replace(b"sha256:", b"http://"),
                        manifest().replace(SHAS[1].encode(), b"../../etc; echo unsafe")):
            self.assertIn(b"Release manifest rejected", self.engine_run("bootstrap", invalid).stderr)
        self.assertEqual(self.calls(), "")

    def test_unsafe_write_modes_and_symlinks(self):
        self.template.chmod(0o666)
        self.assertIn(b"Unsafe ownership or permissions", self.engine_run("bootstrap", manifest(0)).stderr)
        self.template.chmod(0o600)
        self.engine.chmod(0o622)
        self.assertIn(b"Unsafe ownership or permissions", self.engine_run("bootstrap", manifest(0)).stderr)
        self.engine.chmod(0o600)
        self.template.rename(self.root / "elsewhere")
        self.template.symlink_to(self.root / "elsewhere")
        self.assertIn(b"Non-canonical", self.engine_run("bootstrap", manifest(0)).stderr)
        self.assertNotIn("docker pull ", self.calls())
        self.assertNotIn("docker compose ", self.calls())

    def test_first_candidate_never_becomes_baseline_on_failure(self):
        for fault in ("BAD_NETWORK", "LOW_DISK", "FAIL_PULL", "WRONG_LABEL", "NO_IMAGE_EXCLUSION"):
            with self.subTest(fault=fault):
                self.assertNotEqual(self.engine_run("bootstrap", manifest(0), fault).returncode, 0)
                self.assertNotIn(" up ", self.calls())
                self.assertFalse((self.root / "state").exists())
        result = self.engine_run("bootstrap", manifest(0), "FAIL_RECOVERY")
        self.assertIn(b"Incomplete first installation removed", result.stdout)
        self.assertFalse((self.root / "state").exists())
        self.assertFalse((self.root / "active").exists())

    def test_slow_manifest_never_holds_lock_and_times_out(self):
        with subprocess.Popen(["/bin/bash", self.engine, "deploy", self.root],
                              stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE, env=self.env) as sender:
            sender.stdin.write(b"resora-release-v1 ")
            sender.stdin.flush()
            self.assert_success(self.engine_run("status"))
            self.assertNotEqual(sender.wait(timeout=20), 0)
            self.assertIn(b"Release manifest rejected", sender.stderr.read())

    def test_interrupted_bootstrap_can_recover_and_retry(self):
        self.assertNotEqual(self.engine_run("bootstrap", manifest(0), "CRASH").returncode, 0)
        self.assertFalse((self.root / "state").exists())
        pending = (self.root / "pending").read_text().strip()
        self.assertIn(pending.encode(), self.engine_run("status").stdout)
        self.assertIn(b"Release protected", self.engine_run("cleanup", b"", "", pending).stderr)
        self.assertIn(b"Recovery failed", self.engine_run("recover", b"", "FAIL_DOWN").stderr)
        self.assertTrue((self.root / "pending").exists())
        self.assert_success(self.engine_run("recover"))
        self.bootstrap()

    def test_all_preflight_failures_preserve_current(self):
        baseline = self.bootstrap()
        for fault in ("FAIL_PULL", "LOW_DISK", "DRIFT", "MISSING_OLD"):
            with self.subTest(fault=fault):
                (self.root / "calls").write_text("")
                self.assertNotEqual(self.engine_run("deploy", manifest(), fault).returncode, 0)
                self.assertEqual(self.state()[0], baseline)
                self.assertNotIn(" up ", self.calls())

    def test_failed_candidates_and_interruptions_restore_current(self):
        baseline = self.bootstrap()
        for fault in ("FAIL_UP", "FAIL_ORIGIN", "FAIL_API", "FAIL_IDENTITY", "WRONG_PAIR", "INTERRUPT", "BEFORE_COMMIT"):
            with self.subTest(fault=fault):
                result = self.engine_run("deploy", manifest(), fault)
                self.assertIn(b"Recorded healthy release restored", result.stdout)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(self.state(), [baseline, "-", "0"])
                self.assertEqual((self.root / "active").read_text(), baseline)
                self.assertFalse((self.root / "pending").exists())

    def test_failed_recovery_retains_marker_and_snapshot(self):
        baseline = self.bootstrap()
        result = self.engine_run("deploy", manifest(), "FAIL_UP,FAIL_RECOVERY")
        self.assertIn(b"ROLLBACK FAILED", result.stderr)
        pending = (self.root / "pending").read_text().strip()
        self.assertEqual((self.root / "active").read_text(), baseline)
        self.assertNotEqual(pending, baseline)
        self.assertIn(b"Recovery failed", self.engine_run("deploy", manifest(), "FAIL_RECOVERY").stderr)
        (self.runtime / "server.env").write_text("SYNTHETIC=2\n")
        self.assert_success(self.engine_run("deploy", manifest()))
        private = Path(".private/production/server.env")
        self.assertEqual((self.root / "releases" / baseline / private).read_text(), "SYNTHETIC=1\n")
        self.assertEqual((self.root / "releases" / self.state()[0] / private).read_text(), "SYNTHETIC=2\n")

    def test_interrupt_after_state_rename_recovers_committed_pair(self):
        self.bootstrap()
        result = self.engine_run("deploy", manifest(), "AFTER_COMMIT")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.state()[2], "1")
        self.assertEqual((self.root / "active").read_text(), self.state()[0])
        self.assertFalse((self.root / "pending").exists())

    def test_cleanup_protects_active_pointers_and_lock(self):
        stale = self.bootstrap()
        self.assert_success(self.engine_run("deploy", manifest()))
        self.assert_success(self.engine_run("deploy", manifest(2)))
        for protected in self.state()[:2]:
            self.assertIn(b"Release protected", self.engine_run("cleanup", b"", "", protected).stderr)
        self.assertIn(b"Explicit obsolete release ID required", self.engine_run("cleanup", b"", "", "../").stderr)
        with subprocess.Popen(["/usr/bin/flock", "-x", self.root / ".deploy.lock", "/bin/sh", "-c", "echo ready; cat"],
                              stdin=subprocess.PIPE, stdout=subprocess.PIPE, env=self.env) as lock:
            try:
                self.assertEqual(lock.stdout.readline().strip(), b"ready")
                self.assertIn(b"Another deployment", self.engine_run("deploy", manifest(3)).stderr)
                self.assertIn(b"Another deployment", self.engine_run("cleanup", b"", "", stale).stderr)
            finally:
                lock.stdin.close()
        self.assert_success(self.engine_run("cleanup", b"", "", stale))
        self.assertFalse((self.root / "releases" / stale).exists())
        self.assertEqual(len(list((self.root / "retention").iterdir())), 4)

    def test_ssh_only_sends_manifest_and_denies_other_commands(self):
        receiver = self.copy("deploy/main-server/receive.sh", "receive")
        for command in ("", "bash", "resora-release-v1; echo unsafe", "resora-release-v1 extra"):
            result = subprocess.run(["/bin/sh", receiver], env={**self.env, "SSH_ORIGINAL_COMMAND": command},
                                    capture_output=True, timeout=5)
            self.assertIn(b"Only the RESORA", result.stderr)
        path = self.copy("scripts/deploy-prod-ssh.sh", "send")
        env = {**self.env, "VPS_HOST": "synthetic.invalid", "VPS_PORT": "22", "VPS_SSH_KEY": "fixture-private-key",
               "VPS_KNOWN_HOSTS": "fixture-pinned-host-key", "GITHUB_SHA": SHAS[1], "GITHUB_RUN_NUMBER": "1",
               "WEB_DIGEST": digest(1, "web"), "SERVER_DIGEST": digest(1, "server"), "TMPDIR": str(self.root)}
        invalid = subprocess.run(["/bin/bash", path], env={**env, "VPS_HOST": "host; echo unsafe"}, capture_output=True, timeout=5)
        self.assertNotEqual(invalid.returncode, 0)
        self.assertFalse((self.root / "ssh-args").exists())
        self.assert_success(subprocess.run(["/bin/bash", path], env=env, capture_output=True, timeout=5))
        self.assertEqual((self.root / "ssh-manifest").read_bytes(), manifest())
        args = (self.root / "ssh-args").read_text().splitlines()
        self.assertIn("StrictHostKeyChecking=yes", args)
        self.assertIn("GlobalKnownHostsFile=/dev/null", args)
        self.assertIn("RequestTTY=no", args)
        self.assertEqual(args[-2:], ["resora-deploy@synthetic.invalid", "resora-release-v1"])
        self.assertNotIn("fixture-private-key", args)


if __name__ == "__main__":
    tool = Path(sys.argv[0]).name
    if tool in {"curl", "df", "docker", "mv", "ssh"}:
        mock(tool, sys.argv[1:])
    else:
        unittest.main(verbosity=2)
