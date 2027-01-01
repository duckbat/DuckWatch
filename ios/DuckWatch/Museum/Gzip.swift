import Foundation
import zlib

enum GzipError: Error {
    case inflate
}

enum Gzip {
    /// Inflate a gzip stream, matching the website's DecompressionStream('gzip').
    static func inflate(_ data: Data) throws -> Data {
        try data.withUnsafeBytes { raw -> Data in
            guard let input = raw.bindMemory(to: Bytef.self).baseAddress else { throw GzipError.inflate }
            var stream = z_stream()
            stream.next_in = UnsafeMutablePointer(mutating: input)
            stream.avail_in = uInt(data.count)
            var status = inflateInit2_(&stream, 15 + 32, ZLIB_VERSION, Int32(MemoryLayout<z_stream>.size))
            guard status == Z_OK else { throw GzipError.inflate }
            defer { inflateEnd(&stream) }

            var output = Data()
            let chunk = 64 * 1024
            var buffer = [UInt8](repeating: 0, count: chunk)
            repeat {
                let written: Int = buffer.withUnsafeMutableBytes { dest in
                    stream.next_out = dest.bindMemory(to: Bytef.self).baseAddress
                    stream.avail_out = uInt(chunk)
                    status = zlib.inflate(&stream, Z_NO_FLUSH)
                    return chunk - Int(stream.avail_out)
                }
                if written > 0 {
                    output.append(contentsOf: buffer.prefix(written))
                }
            } while status == Z_OK
            guard status == Z_STREAM_END else { throw GzipError.inflate }
            return output
        }
    }
}
