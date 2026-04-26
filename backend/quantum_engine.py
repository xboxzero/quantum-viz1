import numpy as np
from qiskit.circuit import QuantumCircuit, Parameter
from qiskit.quantum_info import Statevector, partial_trace, DensityMatrix
import time
import math


class QuantumWaterEngine:
    def __init__(self, num_qubits=4):
        self.num_qubits = num_qubits
        self.params = {
            "webcam_motion_x": 0.0,
            "webcam_motion_y": 0.0,
            "webcam_brightness": 0.5,
            "audio_bass": 0.0,
            "audio_mid": 0.0,
            "audio_treble": 0.0,
            "audio_volume": 0.0,
            "time_phase": 0.0,
            "turbulence": 0.5,
            "flow_speed": 0.5,
            "entanglement": 0.7,
        }
        self.frame_count = 0

    def build_circuit(self) -> QuantumCircuit:
        qc = QuantumCircuit(self.num_qubits)
        p = self.params
        t = time.time() % (2 * math.pi)

        for i in range(self.num_qubits):
            qc.ry(p["webcam_motion_y"] * math.pi + t * 0.3 * (i + 1), i)
            qc.rz(p["webcam_motion_x"] * math.pi + p["audio_bass"] * math.pi, i)
            qc.rx(p["audio_treble"] * math.pi * 0.5, i)

        ent = p["entanglement"]
        for i in range(self.num_qubits - 1):
            if ent > 0.1:
                qc.cx(i, i + 1)
                qc.rz(ent * math.pi * p["audio_mid"], i + 1)
                qc.cx(i, i + 1)

        if self.num_qubits >= 3 and ent > 0.5:
            qc.ccx(0, 1, 2)

        turb = p["turbulence"]
        for i in range(self.num_qubits):
            qc.rz(turb * math.pi * math.sin(t * 2 + i), i)
            qc.ry(p["webcam_brightness"] * math.pi * 0.3, i)

        qc.h(0)
        if self.num_qubits > 1:
            qc.cx(0, self.num_qubits - 1)

        return qc

    def get_statevector(self, qc: QuantumCircuit) -> np.ndarray:
        sv = Statevector.from_instruction(qc)
        return sv.data

    def statevector_to_particles(self, sv: np.ndarray, num_particles: int = 200) -> list:
        n = len(sv)
        probs = np.abs(sv) ** 2
        phases = np.angle(sv)
        t = time.time()
        p = self.params

        particles = []
        for i in range(num_particles):
            state_idx = i % n
            prob = float(probs[state_idx])
            phase = float(phases[state_idx])

            noise_x = math.sin(t * 0.7 + i * 0.1) * p["turbulence"] * 0.3
            noise_y = math.cos(t * 0.5 + i * 0.13) * p["turbulence"] * 0.2
            noise_z = math.sin(t * 0.3 + i * 0.17) * p["turbulence"] * 0.3

            spread = (i / num_particles) * 2 - 1

            x = math.sin(phase + spread * math.pi) * (1 + prob * 2) + noise_x
            y = -1.5 + prob * 3 + math.sin(t * p["flow_speed"] + i * 0.05) * 0.5 + noise_y
            z = math.cos(phase + spread * math.pi) * (1 + prob * 2) + noise_z

            vx = math.cos(phase) * p["flow_speed"] * 0.5 + p["webcam_motion_x"] * 0.3
            vy = prob * p["flow_speed"] - 0.2 + p["audio_bass"] * 0.5
            vz = math.sin(phase) * p["flow_speed"] * 0.5 + p["webcam_motion_y"] * 0.3

            hue = (phase / (2 * math.pi) + 0.5) % 1.0
            saturation = 0.6 + prob * 0.4
            lightness = 0.4 + p["audio_volume"] * 0.3
            size = 0.02 + prob * 0.08 + p["audio_bass"] * 0.03

            particles.append({
                "x": x, "y": y, "z": z,
                "vx": vx, "vy": vy, "vz": vz,
                "hue": hue, "sat": saturation, "light": lightness,
                "size": size, "prob": prob,
            })

        return particles

    def get_bloch_coords(self, sv: np.ndarray) -> list:
        dm = DensityMatrix(sv)
        coords = []
        for i in range(self.num_qubits):
            keep = [i]
            trace_out = [j for j in range(self.num_qubits) if j != i]
            if trace_out:
                reduced = partial_trace(dm, trace_out)
            else:
                reduced = dm
            rho = reduced.data
            x = float(2 * np.real(rho[0, 1]))
            y = float(2 * np.imag(rho[1, 0]))
            z = float(np.real(rho[0, 0] - rho[1, 1]))
            coords.append({"x": x, "y": y, "z": z})
        return coords

    def get_frame(self, num_particles: int = 200) -> dict:
        self.frame_count += 1
        self.params["time_phase"] = time.time() % (2 * math.pi)

        qc = self.build_circuit()
        sv = self.get_statevector(qc)

        probs = np.abs(sv) ** 2
        phases = np.angle(sv)

        particles = self.statevector_to_particles(sv, num_particles)
        bloch = self.get_bloch_coords(sv)

        circuit_str = str(qc.draw(output="text"))

        return {
            "particles": particles,
            "bloch_spheres": bloch,
            "probabilities": probs.tolist(),
            "phases": phases.tolist(),
            "circuit": circuit_str,
            "num_qubits": self.num_qubits,
            "frame": self.frame_count,
            "params": dict(self.params),
        }

    def update_params(self, new_params: dict):
        for k, v in new_params.items():
            if k in self.params:
                self.params[k] = float(v)
