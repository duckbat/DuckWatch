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
    var id: String { name }
}

struct MovementChapter: Decodable, Hashable {
    var from: Double
    var title: String
    var text: String
}

struct MovementHeader: Decodable {
    var shapes: [String: [Int]]
    var parts: [MovementPart]
    var groups: [String]?
    var chapters: [MovementChapter]?
    var vertices: Int
    var indices: Int
    var whole: Double?
}

struct DecodedMovement {
    var header: MovementHeader
    var scene: SCNScene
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
        _ = try column(header.vertices)
        _ = try column(header.vertices)
        _ = try column(header.vertices)
        let indices = try column(header.indices)

        let scene = SCNScene()
        let root = SCNNode()
        scene.rootNode.addChildNode(root)

        let step: Float = 1 / 2000
        for part in header.parts {
            guard let span = header.shapes[part.shape], span.count == 4 else { continue }
            let start = span[0], count = span[1], first = span[2], length = span[3]
            var positions = [SCNVector3]()
            positions.reserveCapacity(count)
            for i in 0..<count {
                let from = start + i
                positions.append(SCNVector3(Float(xs[from]) * step, Float(ys[from]) * step, Float(zs[from]) * step))
            }
            var triangles = [Int32]()
            triangles.reserveCapacity(length)
            for i in 0..<length {
                triangles.append(indices[first + i])
            }
            let source = SCNGeometrySource(vertices: positions)
            let element = SCNGeometryElement(indices: triangles, primitiveType: .triangles)
            let geometry = SCNGeometry(sources: [source], elements: [element])
            let material = SCNMaterial()
            material.lightingModel = .physicallyBased
            material.diffuse.contents = UIColor(white: 0.82, alpha: 1)
            material.metalness.contents = 0.85
            material.roughness.contents = 0.28
            geometry.materials = [material]

            let mesh = SCNNode(geometry: geometry)
            let pivot = part.pivot + [0, 0, 0]
            let at = part.at + [0, 0, 0]
            mesh.position = SCNVector3(Float(-pivot[0]), Float(-pivot[1]), Float(-pivot[2]))
            let body = SCNNode()
            body.position = SCNVector3(Float(at[0]), Float(at[1]), Float(at[2]))
            body.addChildNode(mesh)
            root.addChildNode(body)
        }

        return DecodedMovement(header: header, scene: scene)
    }
}
