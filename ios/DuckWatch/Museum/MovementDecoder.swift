import Foundation
import SceneKit
import UIKit

struct MovementPart: Decodable, Identifiable, Hashable {
    var name: String
    var label: String?
    var group: String?
    var about: String?
    var shape: String
    var pivot: [Double]
    var at: [Double]
    var order: Double?
    var lift: Double?
    var slide: [Double]?
    var wide: [Double]?
    var tall: [Double]?
    var layOrder: Double?
    var face: Double?
    var swing: Double?
    var wind: Double?
    var fork: Double?
    var step: Double?
    var rotor: Double?
    var wound: Double?
    var heavy: Double?
    var jump: Double?
    var id: String { name }
}

struct MovementChapter: Decodable, Hashable {
    var from: Double
    var title: String
    var text: String
}

struct MovementLight: Decodable {
    var size: Int
    var values: [Int]
}

struct MovementHeader: Decodable {
    var shapes: [String: [Int]]
    var parts: [MovementPart]
    var groups: [String]?
    var chapters: [MovementChapter]?
    var vertices: Int
    var indices: Int
    var whole: Double?
    var finishes: [[Double]]?
    var finishNames: [String]?
    var light: MovementLight?
}

struct MeshShape {
    var positions: [SCNVector3]
    var normals: [SCNVector3]
    var finishes: [UInt8]
    var indices: [Int32]
}

final class DecodedMovement {
    var header: MovementHeader
    var shapes: [String: MeshShape]
    var finishes: [[Double]]
    var light: MovementLight?

    init(header: MovementHeader, shapes: [String: MeshShape], finishes: [[Double]], light: MovementLight?) {
        self.header = header
        self.shapes = shapes
        self.finishes = finishes
        self.light = light
    }

    func makeScene() -> SCNScene {
        let scene = SCNScene()
        let root = SCNNode()
        root.name = "movement"
        scene.rootNode.addChildNode(root)
        let materials = finishes.map(Self.material(for:))
        let fallback = Self.material(for: [0.72, 0.73, 0.76, 0, 0.22, 0.2, 1, 0.2, 0, 0, 0.03, 0])

        for part in header.parts {
            guard let mesh = shapes[part.shape] else { continue }
            let geometry = Self.geometry(mesh: mesh, materials: materials, fallback: fallback)
            let node = SCNNode(geometry: geometry)
            let pivot = part.pivot + [0, 0, 0]
            let at = part.at + [0, 0, 0]
            node.position = SCNVector3(Float(-pivot[0]), Float(-pivot[1]), Float(-pivot[2]))
            let body = SCNNode()
            body.name = part.name
            body.position = SCNVector3(Float(at[0]), Float(at[1]), Float(at[2]))
            body.addChildNode(node)
            root.addChildNode(body)
        }
        return scene
    }

    private static func geometry(mesh: MeshShape, materials: [SCNMaterial], fallback: SCNMaterial) -> SCNGeometry {
        let positions = SCNGeometrySource(vertices: mesh.positions)
        let normals = SCNGeometrySource(normals: mesh.normals)
        var buckets: [Int: [Int32]] = [:]
        var i = 0
        while i + 2 < mesh.indices.count {
            let a = Int(mesh.indices[i])
            let finish = a < mesh.finishes.count ? Int(mesh.finishes[a]) : 0
            buckets[finish, default: []].append(contentsOf: [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]])
            i += 3
        }
        let keys = buckets.keys.sorted()
        var elements: [SCNGeometryElement] = []
        var used: [SCNMaterial] = []
        for key in keys {
            let tris = buckets[key] ?? []
            elements.append(SCNGeometryElement(indices: tris, primitiveType: .triangles))
            used.append(key < materials.count ? materials[key] : fallback)
        }
        if elements.isEmpty {
            elements = [SCNGeometryElement(indices: mesh.indices, primitiveType: .triangles)]
            used = [fallback]
        }
        let geometry = SCNGeometry(sources: [positions, normals], elements: elements)
        geometry.materials = used
        return geometry
    }

    static func material(for finish: [Double]) -> SCNMaterial {
        let f = finish + Array(repeating: 0, count: max(0, 12 - finish.count))
        let color = UIColor(red: f[0], green: f[1], blue: f[2], alpha: 1)
        let kind = f[3]
        let rough = CGFloat(min(1, max(0.04, f[4])))
        let material = SCNMaterial()
        material.lightingModel = .physicallyBased
        material.diffuse.contents = color
        material.isDoubleSided = false
        if kind < 0.5 {
            material.metalness.contents = 0.92
            material.roughness.contents = min(rough, 0.28)
            if kind > 0.2 {
                material.diffuse.contents = UIColor(red: 0.22, green: 0.28, blue: 0.62, alpha: 1)
            } else {
                material.diffuse.contents = UIColor(
                    red: min(1, f[0] * 1.18),
                    green: min(1, f[1] * 1.18),
                    blue: min(1, f[2] * 1.2),
                    alpha: 1
                )
            }
        } else if kind < 1.5 {
            material.metalness.contents = 0.02
            material.roughness.contents = 0.06
            material.diffuse.contents = UIColor(red: max(f[0], 0.55), green: max(f[1], 0.08), blue: max(f[2], 0.1), alpha: 1)
        } else if kind > 3.5 {
            material.metalness.contents = 0
            material.roughness.contents = 0.55
            material.emission.contents = UIColor(white: 0.15, alpha: 1)
        } else {
            material.metalness.contents = 0.08
            material.roughness.contents = max(rough, 0.35)
        }
        return material
    }
}

enum MovementDecoder {
    static func load(from url: URL) async throws -> DecodedMovement {
        let (data, response) = try await URLSession.shared.data(from: url)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200...299).contains(status) else { throw APIClientError.http(status, "The exhibit model could not be loaded.") }
        return try decode(gzipped: data)
    }

    static func decode(gzipped: Data) throws -> DecodedMovement {
        let buffer = try Gzip.inflate(gzipped)
        guard buffer.count >= 4 else { throw APIClientError.decoding }
        let jsonSize = buffer.withUnsafeBytes { $0.loadUnaligned(fromByteOffset: 0, as: UInt32.self).littleEndian }
        let jsonStart = 4
        let jsonEnd = jsonStart + Int(jsonSize)
        guard jsonEnd <= buffer.count else { throw APIClientError.decoding }
        let header = try JSONDecoder().decode(MovementHeader.self, from: buffer.subdata(in: jsonStart..<jsonEnd))

        var offset = jsonEnd
        func column(_ count: Int) throws -> [Int32] {
            let bytesNeeded = count * 3
            guard offset + bytesNeeded <= buffer.count else { throw APIClientError.decoding }
            var values = [Int32](repeating: 0, count: count)
            var value: Int32 = 0
            buffer.withUnsafeBytes { raw in
                let bytes = raw.bindMemory(to: UInt8.self)
                for i in 0..<count {
                    let z = Int32(bytes[offset + i])
                        | (Int32(bytes[offset + i + count]) << 8)
                        | (Int32(bytes[offset + i + 2 * count]) << 16)
                    value += (z & 1) != 0 ? -((z + 1) / 2) : (z / 2)
                    values[i] = value
                }
            }
            offset += bytesNeeded
            return values
        }

        let xs = try column(header.vertices)
        let ys = try column(header.vertices)
        let zs = try column(header.vertices)
        let us = try column(header.vertices)
        let vs = try column(header.vertices)
        let finish = try column(header.vertices)
        let indices = try column(header.indices)

        let step: Float = 1 / 2000
        var shapes: [String: MeshShape] = [:]
        for (name, span) in header.shapes {
            guard span.count == 4 else { continue }
            let start = span[0], count = span[1], first = span[2], length = span[3]
            var positions = [SCNVector3]()
            var normals = [SCNVector3]()
            var finishes = [UInt8]()
            positions.reserveCapacity(count)
            normals.reserveCapacity(count)
            finishes.reserveCapacity(count)
            for i in 0..<count {
                let from = start + i
                positions.append(SCNVector3(Float(xs[from]) * step, Float(ys[from]) * step, Float(zs[from]) * step))
                var nx = Float(us[from] - 2048) / 2047
                var ny = Float(vs[from] - 2048) / 2047
                var nz = 1 - abs(nx) - abs(ny)
                if nz < 0 {
                    let ox = nx, oy = ny
                    nx = (1 - abs(oy)) * (ox < 0 ? -1 : 1)
                    ny = (1 - abs(ox)) * (oy < 0 ? -1 : 1)
                }
                let len = max(0.0001, sqrt(nx * nx + ny * ny + nz * nz))
                normals.append(SCNVector3(nx / len, ny / len, nz / len))
                finishes.append(UInt8(clamping: finish[from]))
            }
            var triangles = [Int32]()
            triangles.reserveCapacity(length)
            for i in 0..<length {
                triangles.append(indices[first + i])
            }
            shapes[name] = MeshShape(positions: positions, normals: normals, finishes: finishes, indices: triangles)
        }

        return DecodedMovement(
            header: header,
            shapes: shapes,
            finishes: header.finishes ?? [],
            light: header.light
        )
    }
}

actor MovementStore {
    static let shared = MovementStore()
    private var cache: [String: DecodedMovement] = [:]

    func load(url: URL) async throws -> DecodedMovement {
        if let cached = cache[url.absoluteString] { return cached }
        let decoded = try await MovementDecoder.load(from: url)
        cache[url.absoluteString] = decoded
        return decoded
    }
}
